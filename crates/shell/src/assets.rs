use std::path::{Component, Path, PathBuf};

pub const ORIGIN: &str = "liner://app";

pub fn mime(path: &Path) -> &'static str {
    match path.extension().and_then(|ext| ext.to_str()) {
        Some("html") => "text/html",
        Some("js") => "text/javascript",
        Some("css") => "text/css",
        Some("json") => "application/json",
        Some("svg") => "image/svg+xml",
        Some("png") => "image/png",
        Some("jpg" | "jpeg") => "image/jpeg",
        Some("webp") => "image/webp",
        Some("woff2") => "font/woff2",
        Some("wasm") => "application/wasm",
        _ => "application/octet-stream",
    }
}

pub fn resolve(root: &Path, url: &str) -> Option<PathBuf> {
    let path = url.strip_prefix(ORIGIN)?.strip_prefix('/')?;
    let path = path.split(['?', '#']).next()?.trim_start_matches('/');
    if path.contains([':', '\\']) {
        return None;
    }
    let relative = Path::new(path);
    // nothing outside the folder, no matter what the url says
    if !relative
        .components()
        .all(|part| matches!(part, Component::Normal(_)))
    {
        return None;
    }
    let file = root.join(relative);
    if file.is_file() {
        Some(file)
    } else if relative.extension().is_none() {
        // client side routes all load the app
        Some(root.join("index.html"))
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stays_inside_the_folder() {
        let root = Path::new("/srv/ui");
        assert_eq!(resolve(root, "liner://app/../secret.txt"), None);
        assert_eq!(resolve(root, "liner://app//etc/passwd.txt"), None);
        assert_eq!(resolve(root, "https://example.com/index.html"), None);
        assert_eq!(
            resolve(root, "liner://app/library?tab=1"),
            Some(root.join("index.html"))
        );
    }
}
