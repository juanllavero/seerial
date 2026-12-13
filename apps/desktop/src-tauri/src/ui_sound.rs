//! The feedback sounds of the interface, for when mpv holds the audio device in exclusive mode and
//! the webview cannot be heard. mpv mixes them into what it is sending to the device (`ao-overlay`,
//! a patch of our libmpv), which reads raw stereo floats from a file.

use std::path::PathBuf;

const MOVEMENT: &[u8] = include_bytes!("../../public/audio/movement.wav");
const INTERACTION: &[u8] = include_bytes!("../../public/audio/interaction.wav");
/// The sounds are 16-bit stereo at this rate
pub const RATE: u32 = 44_100;

/// The content of the `data` chunk of a WAV file
fn samples_of(wav: &[u8]) -> &[u8] {
    // After the RIFF header come the chunks: id, size and content (padded to an even size)
    let mut offset = 12;
    while offset + 8 <= wav.len() {
        let size = u32::from_le_bytes([wav[offset + 4], wav[offset + 5], wav[offset + 6], wav[offset + 7]]) as usize;
        let start = offset + 8;
        if &wav[offset..offset + 4] == b"data" {
            return &wav[start..(start + size).min(wav.len())];
        }
        offset = start + size + size % 2;
    }
    &[]
}

fn to_floats(wav: &[u8]) -> Vec<u8> {
    samples_of(wav)
        .chunks_exact(2)
        .flat_map(|sample| (i16::from_le_bytes([sample[0], sample[1]]) as f32 / 32768.0).to_le_bytes())
        .collect()
}

/// The file mpv reads a sound from, written the first time it is asked for.
pub fn file(sound: &str) -> Result<PathBuf, String> {
    let source = match sound {
        "movement" => MOVEMENT,
        "interaction" => INTERACTION,
        _ => return Err(format!("Unknown sound: {sound}")),
    };
    let folder = std::env::temp_dir().join("seerial-ui-sounds");
    let path = folder.join(format!("{sound}.f32"));
    let content = to_floats(source);
    // Another version of the app may have left other sounds
    if std::fs::read(&path).ok().as_deref() != Some(content.as_slice()) {
        std::fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
        std::fs::write(&path, content).map_err(|e| e.to_string())?;
    }
    Ok(path)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_the_samples_to_floats() {
        let floats = to_floats(MOVEMENT);

        assert_eq!(floats.len(), samples_of(MOVEMENT).len() * 2);
        let peak = floats
            .chunks_exact(4)
            .map(|s| f32::from_le_bytes([s[0], s[1], s[2], s[3]]).abs())
            .fold(0.0, f32::max);
        assert!(peak > 0.0 && peak < 0.1);
    }
}
