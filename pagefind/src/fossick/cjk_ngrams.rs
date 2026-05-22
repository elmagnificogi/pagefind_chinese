//! Extra CJK n-gram tokens so arbitrary substrings of Han text can match search queries.

const MIN_RUN_LEN: usize = 2;
const MAX_RUN_LEN: usize = 128;
const MIN_N: usize = 2;
const MAX_N: usize = 4;

pub fn is_cjk_char(c: char) -> bool {
    matches!(
        c,
        '\u{4e00}'..='\u{9fff}' | '\u{3400}'..='\u{4dbf}' | '\u{f900}'..='\u{faff}'
    )
}

/// Contiguous Han runs (length >= MIN_RUN_LEN) inside arbitrary text.
pub fn extract_cjk_runs(s: &str) -> Vec<String> {
    let mut runs = Vec::new();
    let mut current = String::new();
    for c in s.chars() {
        if is_cjk_char(c) {
            if current.chars().count() < MAX_RUN_LEN {
                current.push(c);
            }
        } else if !current.is_empty() {
            if current.chars().count() >= MIN_RUN_LEN {
                runs.push(current.clone());
            }
            current.clear();
        }
    }
    if !current.is_empty() && current.chars().count() >= MIN_RUN_LEN {
        runs.push(current);
    }
    runs
}

/// Overlapping character n-grams (inclusive bounds) for a Han run.
pub fn cjk_ngrams(run: &str, min_n: usize, max_n: usize) -> Vec<String> {
    let chars: Vec<char> = run.chars().collect();
    let len = chars.len();
    if len < min_n {
        return vec![];
    }
    let max_n = max_n.min(len);
    let mut out = Vec::new();
    for n in min_n..=max_n {
        for i in 0..=len - n {
            out.push(chars[i..i + n].iter().collect());
        }
    }
    out
}

/// All n-gram tokens to add to the index for a piece of text (includes full runs up to 32 chars).
pub fn index_tokens_for_text(s: &str) -> Vec<String> {
    let mut tokens = Vec::new();
    for run in extract_cjk_runs(s) {
        let run_len = run.chars().count();
        if run_len >= MIN_RUN_LEN && run_len <= 32 {
            tokens.push(run.clone());
        }
        tokens.extend(cjk_ngrams(&run, MIN_N, MAX_N));
    }
    tokens
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_runs_and_ngrams() {
        let runs = extract_cjk_runs("奥美（Ogilvy）品牌");
        assert_eq!(runs, vec!["奥美", "品牌"]);
        let grams = cjk_ngrams("品牌定位", 2, 3);
        assert!(grams.contains(&"品牌".to_string()));
        assert!(grams.contains(&"牌定".to_string()));
        assert!(grams.contains(&"定位".to_string()));
        assert!(grams.contains(&"品牌定".to_string()));
    }
}
