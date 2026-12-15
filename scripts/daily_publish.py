"""
Automated Daily Bilingual Article Publisher for Dr. Doaa Abdelrehim (drdoaaabdelrehim.com)
Topics: Education, Training, Curriculum Development, Scientific Research, AI in Education.
Uses free Groq API (openai/gpt-oss-120b) with Pollinations fallback.
"""
import json
import os
import re
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ARTICLES_PATH = ROOT / "data" / "articles.json"
QUEUE_PATH = ROOT / "scripts" / "keywords_queue.json"
SITEMAP_PATH = ROOT / "sitemap.xml"

GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "").strip()

CAT_LABELS = {
    "ai_edu": {"ar": "الذكاء الاصطناعي في التعليم", "en": "AI in Education"},
    "research": {"ar": "البحث العلمي", "en": "Scientific Research"},
    "curriculum": {"ar": "تطوير التعليم والمناهج", "en": "Curriculum Development"},
    "training": {"ar": "التدريب الأكاديمي", "en": "Academic Training"},
}


def build_prompt(topic: dict) -> str:
    return f"""
Write ONE authoritative, academic-yet-practical bilingual article (English + Arabic) for Dr. Doaa Abdelrehim's official website (drdoaaabdelrehim.com).
Target English topic: "{topic['keywordEn']}"
Target Arabic topic: "{topic['keywordAr']}"

Output using ONLY these 6 tags (no JSON, no markdown code fences):
[TITLE_EN]Clear, authoritative English academic/educational article title[/TITLE_EN]
[TITLE_AR]عنوان عربي أكاديمي واحترافي جذاب[/TITLE_AR]
[QUICK_EN]Quick Answer: 2 concise, high-value sentences summarizing the key insight.[/QUICK_EN]
[QUICK_AR]الخلاصة التنفيذية: جملتان مركزتان تلخصان الفكرة الجوهرية للمقال.[/QUICK_AR]
[BODY_EN]<p>Write a comprehensive 900-1100 word English article using clean <p>, <h3> (4-5 sections), <ul><li> practical checklists, and a 3-question <h3>Frequently Asked Questions</h3> section at the end.</p>[/BODY_EN]
[BODY_AR]<p>اكتب مقالاً أكاديمياً تطبيقياً شاملاً من 900-1100 كلمة بالعربية الفصحى الرصينة باستخدام وسوم <p> و<h3> (4-5 عناوين فرعية) و<ul><li> وأمثلة تطبيقية وقسم <h3>الأسئلة الشائعة</h3> من 3 أسئلة في النهاية.</p>[/BODY_AR]
"""


def extract_tag(text: str, tag: str, fallback: str = "") -> str:
    m = re.search(rf"\[{tag}\]([\s\S]*?)\[/{tag}\]", text, re.IGNORECASE)
    if m:
        return m.group(1).strip()
    m_open = re.search(rf"\[{tag}\]([\s\S]*)", text, re.IGNORECASE)
    if m_open:
        return m_open.group(1).strip()
    if fallback:
        return fallback
    raise ValueError(f"Missing tag [{tag}]")


def call_openai_api(url: str, model: str, prompt: str, token: str = "") -> str:
    payload = json.dumps({
        "model": model,
        "messages": [
            {"role": "system", "content": "Follow the exact 6-tag output format."},
            {"role": "user", "content": prompt}
        ],
        "temperature": 0.7,
        "max_tokens": 7000
    }).encode("utf-8")

    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "DrDoaaAutoPublisher/1.0"
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"

    req = urllib.request.Request(url, data=payload, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=90) as resp:
        raw = resp.read().decode("utf-8")
    data = json.loads(raw)
    return data["choices"][0]["message"]["content"]


def generate_article(topic: dict) -> dict:
    prompt = build_prompt(topic)
    if GROQ_API_KEY:
        raw = call_openai_api("https://api.groq.com/openai/v1/chat/completions", "openai/gpt-oss-120b", prompt, GROQ_API_KEY)
    else:
        raw = call_openai_api("https://text.pollinations.ai/openai", "openai", prompt)

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    cat = topic["cat"]
    return {
        "cat": cat,
        "date": today,
        "readTime": {"ar": "6 دقائق", "en": "6 min read"},
        "tag": CAT_LABELS.get(cat, CAT_LABELS["ai_edu"]),
        "title": {
            "ar": extract_tag(raw, "TITLE_AR", topic["keywordAr"]),
            "en": extract_tag(raw, "TITLE_EN", topic["keywordEn"]),
        },
        "quickAnswer": {
            "ar": extract_tag(raw, "QUICK_AR", topic["keywordAr"]),
            "en": extract_tag(raw, "QUICK_EN", topic["keywordEn"]),
        },
        "body": {
            "ar": extract_tag(raw, "BODY_AR", raw),
            "en": extract_tag(raw, "BODY_EN", raw),
        },
    }


def main():
    queue = json.loads(QUEUE_PATH.read_text(encoding="utf-8"))
    if not queue:
        print("Keyword queue empty; nothing to publish.")
        return

    topic = queue.pop(0)
    queue.append(topic)  # rotate endlessly

    article = generate_article(topic)
    ARTICLES_PATH.parent.mkdir(parents=True, exist_ok=True)
    articles = json.loads(ARTICLES_PATH.read_text(encoding="utf-8")) if ARTICLES_PATH.exists() else []
    articles.insert(0, article)

    ARTICLES_PATH.write_text(json.dumps(articles, ensure_ascii=False, indent=2), encoding="utf-8")
    QUEUE_PATH.write_text(json.dumps(queue, ensure_ascii=False, indent=2), encoding="utf-8")

    if SITEMAP_PATH.exists():
        today = article["date"]
        sm = SITEMAP_PATH.read_text(encoding="utf-8")
        sm = re.sub(r"(<loc>https://drdoaaabdelrehim\.com/blog\.html</loc>\s*<lastmod>)[^<]*(</lastmod>)", rf"\g<1>{today}\g<2>", sm)
        SITEMAP_PATH.write_text(sm, encoding="utf-8")

    print(f"Published: {article['title']['en']} ({article['date']})")


if __name__ == "__main__":
    main()
