"""
Automated Daily Bilingual Article Publisher for Dr. Doaa Abdelrehim (drdoaaabdelrehim.com)
Topics: Education, Training, Curriculum Development, Scientific Research, AI in Education.
Uses free Groq API (openai/gpt-oss-120b) with Pollinations fallback.
"""
import json
import os
import re
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ARTICLES_PATH = ROOT / "data" / "articles.json"
QUEUE_PATH = ROOT / "scripts" / "keywords_queue.json"
SITEMAP_PATH = ROOT / "sitemap.xml"
IMAGES_DIR = ROOT / "images"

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
    m_open = re.search(
        rf"\[{tag}\]([\s\S]*?)(?=\[(?:TITLE|QUICK|BODY)_(?:EN|AR)\]|$)",
        text,
        re.IGNORECASE,
    )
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


def generate_article_image(title_en: str, cat: str, date_str: str) -> str:
    IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    slug = re.sub(r"[^a-z0-9]+", "-", title_en.lower()).strip("-")[:45]
    filename = f"drdoaaabdelrehim-com-{date_str}-{slug}.jpg"
    out_path = IMAGES_DIR / filename

    theme_hints = {
        "ai_edu": "futuristic holographic AI neural nodes, glowing smart tablet, classroom innovation",
        "research": "academic journal papers, peer review network, magnifying glass, data charts, library",
        "curriculum": "interactive modular curriculum blocks, university lecture hall, digital learning flow",
        "training": "faculty workshop collaboration, presentation screen, skill badges, mentorship",
    }
    hint = theme_hints.get(cat, theme_hints["ai_edu"])
    prompt = (
        f"clean 3d isometric editorial illustration representing '{title_en}', {hint}, "
        "deep navy blue background with warm gold and cyan glowing accents, ultra-clean minimalist academic tech aesthetic, no text, no letters, no watermark"
    )
    seed = int(date_str.replace("-", ""))
    url = f"https://image.pollinations.ai/prompt/{urllib.parse.quote(prompt)}?width=1200&height=630&nologo=true&seed={seed}"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "DrDoaaAutoPublisher/1.0"})
        with urllib.request.urlopen(req, timeout=45) as resp:
            img_bytes = resp.read()
        if len(img_bytes) > 5000:
            out_path.write_bytes(img_bytes)
            return f"images/{filename}"
    except Exception as e:
        print("Image generation fallback:", e)

    existing = sorted(p.name for p in IMAGES_DIR.glob("drdoaaabdelrehim-com-*.jpg"))
    if existing:
        idx = seed % len(existing)
        return f"images/{existing[idx]}"
    return "cover.jpg"


def generate_article(topic: dict) -> dict:
    prompt = build_prompt(topic)
    if GROQ_API_KEY:
        raw = call_openai_api("https://api.groq.com/openai/v1/chat/completions", "openai/gpt-oss-120b", prompt, GROQ_API_KEY)
    else:
        raw = call_openai_api("https://text.pollinations.ai/openai", "openai", prompt)

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    cat = topic["cat"]
    title_en = extract_tag(raw, "TITLE_EN", topic["keywordEn"])
    title_ar = extract_tag(raw, "TITLE_AR", topic["keywordAr"])
    image_rel = generate_article_image(title_en, cat, today)
    return {
        "cat": cat,
        "date": today,
        "readTime": {"ar": "6 دقائق", "en": "6 min read"},
        "tag": CAT_LABELS.get(cat, CAT_LABELS["ai_edu"]),
        "title": {
            "ar": title_ar,
            "en": title_en,
        },
        "quickAnswer": {
            "ar": extract_tag(raw, "QUICK_AR", topic["keywordAr"]),
            "en": extract_tag(raw, "QUICK_EN", topic["keywordEn"]),
        },
        "body": {
            "ar": extract_tag(raw, "BODY_AR", raw),
            "en": extract_tag(raw, "BODY_EN", raw),
        },
        "image": image_rel,
        "imageAlt": f"Dr. Doaa Abdelrehim (drdoaaabdelrehim.com) — {title_en}",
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
