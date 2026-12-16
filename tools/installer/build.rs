use std::{env, path::PathBuf};

fn main() {
  if !matches!(
    env::var("CARGO_CFG_TARGET_OS").as_deref(),
    Ok("windows" | "linux")
  ) {
    return;
  }
  println!("cargo:rerun-if-env-changed=LINER_SETUP_PAYLOAD");
  let path = env::var_os("LINER_SETUP_PAYLOAD").map(PathBuf::from);
  let payload = match path {
    Some(path) => {
      assert!(
        path.is_file(),
        "missing installer payload: {}",
        path.display()
      );
      println!("cargo:rerun-if-changed={}", path.display());
      path.canonicalize().expect("resolve installer payload")
    }
    None if env::var("PROFILE").as_deref() == Ok("release") => {
      panic!(
        "set LINER_SETUP_PAYLOAD to the app binary on Linux or the compiled Inno Setup executable on Windows"
      );
    }
    None => {
      // allow cargo check and unit tests before packaging
      let path = PathBuf::from(env::var_os("OUT_DIR").unwrap()).join("empty.bin");
      std::fs::write(&path, []).unwrap();
      path
    }
  };
  println!("cargo:rustc-env=LINER_SETUP_PAYLOAD={}", payload.display());
  #[cfg(windows)]
  {
    println!("cargo:rerun-if-changed=setup.rc");
    println!("cargo:rerun-if-changed=setup.manifest");
    println!("cargo:rerun-if-changed=assets/liner.ico");
    embed_resource::compile("setup.rc", embed_resource::NONE)
      .manifest_required()
      .expect("compile installer resources");
  }
}
