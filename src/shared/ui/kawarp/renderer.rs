use image::RgbaImage;
use wgpu::{self as gpu, util::DeviceExt};

const BLUR: u32 = 160;

pub(crate) struct Kawarp {
  device: gpu::Device,
  queue: gpu::Queue,
  linear: gpu::Sampler,
  prepare: gpu::ComputePipeline,
  blend: gpu::ComputePipeline,
  warp: gpu::ComputePipeline,
  finish: gpu::ComputePipeline,
  params: gpu::Buffer,
  current: Option<gpu::Texture>,
  transition: Option<(f32, Pass)>,
  mixed: gpu::Texture,
  frame: Option<Frame>,
}

struct Frame {
  output: gpu::Texture,
  staging: gpu::Buffer,
  stride: u32,
  warp: Pass,
  warp_transition: Pass,
  finish: Pass,
}

struct Pass {
  pipeline: gpu::ComputePipeline,
  bindings: gpu::BindGroup,
  groups_x: u32,
  groups_y: u32,
}

impl Pass {
  fn run(&self, encoder: &mut gpu::CommandEncoder) {
    let mut pass = encoder.begin_compute_pass(&Default::default());
    pass.set_pipeline(&self.pipeline);
    pass.set_bind_group(0, &self.bindings, &[]);
    pass.dispatch_workgroups(self.groups_x, self.groups_y, 1);
  }
}

fn texture(
  device: &gpu::Device,
  width: u32,
  height: u32,
  usage: gpu::TextureUsages,
) -> gpu::Texture {
  device.create_texture(&gpu::TextureDescriptor {
    label: Some("Kawarp"),
    size: gpu::Extent3d {
      width,
      height,
      depth_or_array_layers: 1,
    },
    mip_level_count: 1,
    sample_count: 1,
    dimension: gpu::TextureDimension::D2,
    // Electron filters gamma-encoded values and rounds each pass to RGBA8.
    format: gpu::TextureFormat::Rgba8Unorm,
    usage: gpu::TextureUsages::TEXTURE_BINDING | usage,
    view_formats: &[],
    texture_binding_view_dimension: None,
  })
}

fn uniform(device: &gpu::Device, offset: f32) -> gpu::Buffer {
  let mut bytes = [0; 16];
  bytes[..4].copy_from_slice(&offset.to_ne_bytes());
  device.create_buffer_init(&gpu::util::BufferInitDescriptor {
    label: Some("Kawarp parameters"),
    contents: &bytes,
    usage: gpu::BufferUsages::UNIFORM | gpu::BufferUsages::COPY_DST,
  })
}

fn warp_size(edge: u32) -> u32 {
  ((edge + 2) / 4).max(1)
}

fn blend_at(elapsed: f32) -> f32 {
  0.5 - 0.5 * (elapsed.clamp(0.0, 1.0) * std::f32::consts::PI).cos()
}

impl Kawarp {
  pub(crate) fn new() -> Result<Self, String> {
    let instance = gpu::Instance::new(gpu::InstanceDescriptor::new_without_display_handle());
    let adapter = pollster::block_on(instance.request_adapter(&gpu::RequestAdapterOptions {
      power_preference: gpu::PowerPreference::LowPower,
      ..Default::default()
    }))
    .map_err(|e| e.to_string())?;
    let (device, queue) =
      pollster::block_on(adapter.request_device(&Default::default())).map_err(|e| e.to_string())?;
    let scope = device.push_error_scope(gpu::ErrorFilter::Validation);
    let module = device.create_shader_module(gpu::include_wgsl!("kawarp.wgsl"));
    let pipeline = |name| {
      device.create_compute_pipeline(&gpu::ComputePipelineDescriptor {
        label: Some(name),
        layout: None,
        module: &module,
        entry_point: Some(name),
        compilation_options: Default::default(),
        cache: None,
      })
    };
    let result = Self {
      prepare: pipeline("prepare"),
      blend: pipeline("blend"),
      warp: pipeline("warp"),
      finish: pipeline("finish"),
      params: uniform(&device, 0.0),
      linear: device.create_sampler(&gpu::SamplerDescriptor {
        mag_filter: gpu::FilterMode::Linear,
        min_filter: gpu::FilterMode::Linear,
        ..Default::default()
      }),
      mixed: texture(&device, BLUR, BLUR, gpu::TextureUsages::STORAGE_BINDING),
      current: None,
      transition: None,
      frame: None,
      device,
      queue,
    };
    if let Some(err) = pollster::block_on(scope.pop()) {
      return Err(err.to_string());
    }
    Ok(result)
  }

  fn pass<const SIDE: u32>(
    &self,
    pipeline: &gpu::ComputePipeline,
    source: &gpu::Texture,
    dest: &gpu::Texture,
    params: &gpu::Buffer,
    next: Option<&gpu::Texture>,
  ) -> Pass {
    let input = source.create_view(&Default::default());
    let output = dest.create_view(&Default::default());
    let second = next.map(|t| t.create_view(&Default::default()));
    let mut entries = vec![
      gpu::BindGroupEntry {
        binding: 0,
        resource: gpu::BindingResource::TextureView(&input),
      },
      gpu::BindGroupEntry {
        binding: 1,
        resource: gpu::BindingResource::Sampler(&self.linear),
      },
      gpu::BindGroupEntry {
        binding: 2,
        resource: gpu::BindingResource::TextureView(&output),
      },
      gpu::BindGroupEntry {
        binding: 3,
        resource: params.as_entire_binding(),
      },
    ];
    if let Some(view) = &second {
      entries.push(gpu::BindGroupEntry {
        binding: 4,
        resource: gpu::BindingResource::TextureView(view),
      });
    }
    let bindings = self.device.create_bind_group(&gpu::BindGroupDescriptor {
      label: Some("Kawarp"),
      layout: &pipeline.get_bind_group_layout(0),
      entries: &entries,
    });
    Pass {
      pipeline: pipeline.clone(),
      bindings,
      groups_x: dest.width().div_ceil(SIDE),
      groups_y: dest.height().div_ceil(SIDE),
    }
  }

  fn check_size(&self, width: u32, height: u32) -> Result<(), String> {
    let limit = self.device.limits().max_texture_dimension_2d;
    if width.min(height) == 0 || width.max(height) > limit {
      return Err(format!("Unsupported Kawarp texture: {width}×{height}"));
    }
    Ok(())
  }

  pub(crate) fn set_cover(&mut self, cover: &RgbaImage, seconds: f32) -> Result<(), String> {
    let (width, height) = cover.dimensions();
    self.check_size(width, height)?;
    let source = texture(&self.device, width, height, gpu::TextureUsages::COPY_DST);
    self.queue.write_texture(
      source.as_image_copy(),
      cover.as_raw(),
      gpu::TexelCopyBufferLayout {
        offset: 0,
        bytes_per_row: Some(width * 4),
        rows_per_image: None,
      },
      source.size(),
    );
    let album = || {
      texture(
        &self.device,
        BLUR,
        BLUR,
        gpu::TextureUsages::STORAGE_BINDING,
      )
    };
    let (mut read, mut write) = (album(), album());
    let mut encoder = self.device.create_command_encoder(&Default::default());
    self
      .pass::<8>(
        &self.prepare,
        &source,
        &read,
        &uniform(&self.device, 0.0),
        None,
      )
      .run(&mut encoder);
    for i in 0..8 {
      let offset = uniform(&self.device, i as f32 + 0.5);
      self
        .pass::<8>(&self.prepare, &read, &write, &offset, None)
        .run(&mut encoder);
      std::mem::swap(&mut read, &mut write);
    }
    self.queue.submit([encoder.finish()]);
    self.transition = self.current.as_ref().map(|old| {
      (
        seconds,
        self.pass::<8>(&self.blend, old, &self.mixed, &self.params, Some(&read)),
      )
    });
    self.current = Some(read);
    self.frame = None;
    Ok(())
  }

  fn frame(&self, cover: &gpu::Texture, width: u32, height: u32) -> Frame {
    let warp = texture(
      &self.device,
      warp_size(width),
      warp_size(height),
      gpu::TextureUsages::STORAGE_BINDING,
    );
    let output = texture(
      &self.device,
      width,
      height,
      gpu::TextureUsages::STORAGE_BINDING | gpu::TextureUsages::COPY_SRC,
    );
    let stride = (width * 4).next_multiple_of(gpu::COPY_BYTES_PER_ROW_ALIGNMENT);
    let staging = self.device.create_buffer(&gpu::BufferDescriptor {
      label: Some("Kawarp frame"),
      size: u64::from(stride) * u64::from(height),
      usage: gpu::BufferUsages::COPY_DST | gpu::BufferUsages::MAP_READ,
      mapped_at_creation: false,
    });
    Frame {
      warp: self.pass::<8>(&self.warp, cover, &warp, &self.params, None),
      warp_transition: self.pass::<8>(&self.warp, &self.mixed, &warp, &self.params, None),
      finish: self.pass::<16>(&self.finish, &warp, &output, &self.params, None),
      output,
      stride,
      staging,
    }
  }

  /// The caller supplies canvas pixels (half the logical bounds) and a clock
  /// that pauses while hidden. GPUI takes opaque BGRA, not RGBA.
  pub(crate) fn render(
    &mut self,
    width: u32,
    height: u32,
    seconds: f32,
  ) -> Result<RgbaImage, String> {
    self.check_size(width, height)?;
    let cover = self.current.as_ref().ok_or("Missing Kawarp cover")?;
    if self
      .frame
      .as_ref()
      .is_none_or(|f| f.output.width() != width || f.output.height() != height)
    {
      self.frame = Some(self.frame(cover, width, height));
    }
    let frame = self.frame.as_ref().unwrap();
    let mut encoder = self.device.create_command_encoder(&Default::default());
    let blend = if let Some((start, pass)) = &self.transition
      && seconds - *start < 1.0
    {
      pass.run(&mut encoder);
      frame.warp_transition.run(&mut encoder);
      blend_at(seconds - *start)
    } else {
      self.transition = None;
      frame.warp.run(&mut encoder);
      1.0
    };
    let mut bytes = [0; 8];
    bytes[..4].copy_from_slice(&seconds.to_ne_bytes());
    bytes[4..].copy_from_slice(&blend.to_ne_bytes());
    self.queue.write_buffer(&self.params, 0, &bytes);
    frame.finish.run(&mut encoder);
    encoder.copy_texture_to_buffer(
      frame.output.as_image_copy(),
      gpu::TexelCopyBufferInfo {
        buffer: &frame.staging,
        layout: gpu::TexelCopyBufferLayout {
          offset: 0,
          bytes_per_row: Some(frame.stride),
          rows_per_image: None,
        },
      },
      frame.output.size(),
    );
    self.queue.submit([encoder.finish()]);
    let (tx, rx) = std::sync::mpsc::sync_channel(1);
    frame.staging.map_async(gpu::MapMode::Read, .., move |r| {
      let _ = tx.send(r);
    });
    self
      .device
      .poll(gpu::PollType::wait_indefinitely())
      .map_err(|e| e.to_string())?;
    rx.recv()
      .map_err(|e| e.to_string())?
      .map_err(|e| e.to_string())?;
    let mapped = frame
      .staging
      .get_mapped_range(..)
      .map_err(|e| e.to_string())?;
    let mut image = RgbaImage::new(width, height);
    for (src, dst) in mapped
      .chunks_exact(frame.stride as usize)
      .zip(image.chunks_exact_mut(width as usize * 4))
    {
      dst.copy_from_slice(&src[..dst.len()]);
    }
    drop(mapped);
    frame.staging.unmap();
    Ok(image)
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn quarter_size_rounds_half_up_and_never_vanishes() {
    assert_eq!([1, 5, 6, 390, 600].map(warp_size), [1, 1, 2, 98, 150]);
  }

  #[test]
  fn album_transition_takes_one_second() {
    assert_eq!(blend_at(-1.0), 0.0);
    assert!((blend_at(0.5) - 0.5).abs() < 1e-6);
    assert_eq!(blend_at(1.0), 1.0);
    assert_eq!(blend_at(1.5), 1.0);
  }
}
