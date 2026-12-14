//! Physical preset from VolumePicker.tsx. GPUI retains velocity by element id.
use gpui::SpringConfig;

pub const CONTROL: SpringConfig = SpringConfig::new(400., 30., 0.8);

#[cfg(test)]
mod tests {
    use super::*;
    use gpui::SpringState;

    #[test]
    fn interrupted_motion_is_independent_of_refresh_rate() {
        let sample = |hz: usize| {
            let mut s = SpringState {
                position: 0.,
                velocity: 0.,
            };
            for i in 0..hz / 5 {
                let target = if i < hz / 10 { 1. } else { 0. };
                s = CONTROL.step(s, target, 1. / hz as f32);
            }
            s
        };
        let reference = sample(60);
        assert!(reference.position > 0. && reference.velocity < 0.);
        for hz in [90, 120, 240] {
            let s = sample(hz);
            assert!((s.position - reference.position).abs() < 0.0001);
            assert!((s.velocity - reference.velocity).abs() < 0.001);
        }
    }
}
