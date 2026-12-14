use url::Url;

pub fn origin(url: &str) -> Result<String, String> {
    let url = Url::parse(url).map_err(|error| error.to_string())?;
    if !matches!(url.scheme(), "http" | "https")
        || !url.username().is_empty()
        || url.password().is_some()
    {
        return Err("expected an HTTP(S) UI URL without credentials".into());
    }
    Ok(url.origin().ascii_serialization())
}

pub fn inside(url: &str, origin: &str) -> bool {
    url.strip_prefix(origin)
        .is_some_and(|rest| rest.is_empty() || rest.starts_with('/'))
}

pub fn external(url: &str, app: &str) -> Option<Url> {
    let target = Url::parse(url).ok()?;
    (origin(target.as_str()).ok()? != app).then_some(target)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_main_app_origin_is_internal() {
        let local = origin("https://LOCALHOST:443/dev?q=abc").unwrap();
        assert_eq!(local, "https://localhost");
        assert!(inside("https://localhost/#/player", &local));
        assert!(!inside("https://localhost:5000/", &local));
        assert!(!inside("https://localhost.example/", &local));
        assert!(inside("liner://app/album/1", "liner://app"));
        assert!(!inside("liner://app2/", "liner://app"));
    }

    #[test]
    fn the_desktop_browser_only_receives_external_web_links() {
        for target in [
            "file:///tmp/song",
            "data:text/plain,x",
            "liner://app/",
            "mailto:a@b",
            "https://user:pass@example.org",
            "https://localhost/",
        ] {
            assert!(external(target, "https://localhost").is_none());
        }
        let url = "https://example.org/signin?x=1&y=two#done";
        assert_eq!(external(url, "liner://app").unwrap().as_str(), url);
    }
}
