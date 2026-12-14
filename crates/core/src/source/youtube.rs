//! YouTube video metadata, independent of how the responses are fetched.

use serde_json::Value;

#[derive(Debug, PartialEq, Eq)]
pub struct VideoMetadata {
    pub title: Option<String>,
    pub artist: Option<String>,
}

/// Match the music client's first queue item. Fall back to oEmbed separately
/// for each missing field. Pass `Value::Null` for an unavailable response.
pub fn video_metadata(oembed: &Value, watch_next: &Value) -> VideoMetadata {
    let tabs = &watch_next["contents"]["singleColumnMusicWatchNextResultsRenderer"]["tabbedRenderer"]
        ["watchNextTabbedResultsRenderer"]["tabs"];
    let queue = &tabs[0]["tabRenderer"]["content"]["musicQueueRenderer"]["content"]["playlistPanelRenderer"]
        ["contents"];
    let video = &queue[0]["playlistPanelVideoRenderer"];
    VideoMetadata {
        title: first_run(&video["title"])
            .or_else(|| nonempty(&oembed["title"]))
            .map(str::to_owned),
        artist: first_run(&video["longBylineText"])
            .or_else(|| nonempty(&oembed["author_name"]))
            .map(str::to_owned),
    }
}

fn first_run(field: &Value) -> Option<&str> {
    let run = field["runs"]
        .as_array()?
        .iter()
        .find(|run| run.is_object())?;
    nonempty(&run["text"])
}

fn nonempty(value: &Value) -> Option<&str> {
    value.as_str().filter(|s| !s.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn watch_next(video: Value) -> Value {
        let queue = json!({"playlistPanelRenderer": {"contents": [
            {"playlistPanelVideoRenderer": video},
            {"playlistPanelVideoRenderer": {"title": {"runs": [{"text": "Other song"}]}}}
        ]}});
        let tab = json!({"tabRenderer": {"content": {"musicQueueRenderer": {"content": queue}}}});
        json!({"contents": {"singleColumnMusicWatchNextResultsRenderer": {
            "tabbedRenderer": {"watchNextTabbedResultsRenderer": {"tabs": [tab]}}
        }}})
    }

    #[test]
    fn music_fields_take_priority_and_only_use_the_first_run() {
        let next = watch_next(json!({
            "title": {"runs": [null, {"text": "Ночь"}, {"text": " (live)"}]},
            "longBylineText": {"runs": [{"text": "Север"}, {"text": " • 2026"}]}
        }));
        let embed = json!({"title": "Video title", "author_name": "Channel"});
        let meta = video_metadata(&embed, &next);
        assert_eq!(meta.title.as_deref(), Some("Ночь"));
        assert_eq!(meta.artist.as_deref(), Some("Север"));
    }

    #[test]
    fn missing_fields_fall_back_independently_not_to_another_run_or_song() {
        let embed = json!({"title": "Video title", "author_name": "Channel"});
        let next = watch_next(json!({
            "title": {"runs": [{"text": ""}, {"text": "Other text"}]},
            "longBylineText": {"runs": [{"text": "Artist"}]}
        }));
        let meta = video_metadata(&embed, &next);
        assert_eq!(meta.title.as_deref(), Some("Video title"));
        assert_eq!(meta.artist.as_deref(), Some("Artist"));

        let next = watch_next(json!({
            "title": {"runs": [{"text": "Song"}]},
            "longBylineText": {"runs": [{"text": 12}]}
        }));
        let meta = video_metadata(&embed, &next);
        assert_eq!(meta.title.as_deref(), Some("Song"));
        assert_eq!(meta.artist.as_deref(), Some("Channel"));
    }

    #[test]
    fn unavailable_or_malformed_responses_do_not_invent_metadata() {
        let meta = video_metadata(&json!({"title": "", "author_name": false}), &Value::Null);
        assert_eq!(meta.title, None);
        assert_eq!(meta.artist, None);
        let meta = video_metadata(&Value::Null, &watch_next(json!({"title": {"runs": {}}})));
        assert_eq!(meta.title, None);
        assert_eq!(meta.artist, None);
    }
}
