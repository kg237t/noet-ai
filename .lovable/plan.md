⚠️ **Rotate your Gemini key first.** You pasted `AIzaSyDQMnsq…14ik` in plain chat. Anyone reading this conversation can use it. Go to Google AI Studio → API keys → delete that key → create a new one. I'll then ask you to paste the **new** one into a secure secret form. I will not store the leaked key.

---

## What I'll build

### 1. Rebrand → Noetrix
- App name, page title, meta tags, header logo, footer.
- New theme tokens (Electric Mint): bg `#0d1b2a`, surface `#1b4332`, primary `#2dd4a8`, accent `#73ffb8`. Light + dark variants. Update `src/styles.css`.

### 2. Auth (Google + email)
- Enable Google via the Lovable broker (`lovable.auth.signInWithOAuth("google")`) + email/password.
- New routes: `/login`, `/_authenticated/*` layout guard.
- Header shows Sign in / avatar + Sign out.
- App is **usable without login** for one-off PDF uploads, but saving requires login.

### 3. NCERT chapter library (auto-fetch)
- Static JSON manifest in `src/data/ncert.ts` mapping Class → Subject → Chapter → official `ncert.nic.in` PDF URL. I'll seed Class 10 Science, Class 10 Social Science, Class 12 Physics, Chemistry, Biology to start (≈40 chapters). Other classes show "coming soon" with PDF-upload fallback.
- Server function fetches the PDF, extracts text, generates notes — same pipeline as upload.
- Heads-up: ncert.nic.in PDFs are scanned for some chapters → those will fall back to "please upload" until OCR is added.

### 4. Gemini direct API (your key)
- Replace Lovable AI Gateway calls with direct Google Generative Language API: `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent`.
- Read `GEMINI_API_KEY` from `process.env` inside server functions only — never shipped to the browser.

### 5. Cloud-cached, reusable notes
- New table `cached_notes`: `content_hash` (sha256 of extracted text + class + subject + language) → `notes` JSONB. Public read, service-role write. Same PDF / same chapter request = instant return, no Gemini call.
- New table `saved_notes`: per-user library. Columns: `user_id`, `title`, `source` (`upload`/`ncert`), `class_level`, `subject`, `notes` JSONB, `created_at`. RLS: users only see their own.
- New page `/_authenticated/library` — grid of saved notes, click to re-open in StudyView.
- "Save to my library" button on the StudyView (visible when logged in).

### 6. Exam-pattern question generator (new tab)
- New tab in StudyView: **"Board Exam Predictor"** (only enabled for Class 10 / 12).
- Server function calls Gemini with a prompt instructing it to generate 8–10 questions in the style of recent CBSE board papers, mixing question types (1/2/3/5-mark), with mark allocation, difficulty tag, and a model answer. Each question tagged with the pattern it mimics (e.g. "VSA 1-mark", "Case-study 4-mark", "LA 5-mark").
- Cached the same way as notes (per chapter+class).

---

## Technical layout

```text
src/
  data/ncert.ts                       # chapter manifest
  routes/
    __root.tsx                        # auth listener + cache invalidation
    index.tsx                         # landing: Library picker + Upload
    login.tsx
    _authenticated.tsx                # auth guard
    _authenticated/library.tsx        # saved notes grid
    _authenticated/library.$id.tsx    # view a saved note
  lib/
    notes.functions.ts                # generateStudyNotes + generateExamQuestions + cache
    library.functions.ts              # save / list / get / delete saved notes
    ncert.functions.ts                # fetch chapter PDF server-side
    hash.ts                           # sha256 helper
  components/
    StudyView.tsx                     # + ExamPredictor tab + Save button
    ChapterPicker.tsx                 # NEW: class/subject/chapter dropdowns
    AuthButton.tsx                    # NEW: header sign-in/avatar
```

DB migrations:
- `cached_notes(content_hash text pk, kind text, notes jsonb, created_at)`
- `saved_notes(id uuid pk, user_id uuid, title, source, class_level, subject, content_hash, notes jsonb, created_at)` + RLS

Secrets:
- `GEMINI_API_KEY` (you paste the **rotated** key)

---

## Order of execution
1. Rotate key (you) → I request `GEMINI_API_KEY` secret.
2. Run DB migration (you approve).
3. Enable Google auth.
4. Theme + rebrand.
5. Seed NCERT manifest + chapter picker UI.
6. Switch generator to Gemini direct + caching.
7. Saved library routes.
8. Exam predictor tab.

Confirm and I'll start with step 1 (asking for the rotated key).