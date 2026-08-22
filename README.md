# Remix of Noetrix 1.0

Build an AI-powered web app that converts uploaded NCERT textbook or chapter PDFs into structured, easy-to-understand study notes for students.

Core Features:

PDF Upload

 Allow users to upload NCERT textbook PDFs or individual chapter PDFs

 Support Hindi and English PDFs

 Extract text accurately from scanned and digital PDFs

Smart Notes Generation
After processing the PDF, generate:

Simple Explanation: Rewrite content in the easiest possible language (student-friendly, like teaching a beginner)

Detailed Notes: Well-structured with headings, subheadings, and bullet points

Key Facts & Points: Highlight important facts for quick revision

Concept Breakdown: Explain complex topics step-by-step

Practice Section

 Generate practice questions (short answer, long answer, MCQs)

 Include answers with explanations

 Difficulty levels: Easy, Medium, Hard

Exam-Focused Questions

 Identify and generate high-probability exam questions

 Tag them as “Most Likely to be Asked”

 Include previous exam-style questions if possible

Chapter Summary

 Provide a quick revision summary (1–2 pages worth)

 Include formulas, definitions, and key takeaways

Interactive UI

 Clean student-friendly interface

 Tabs for:

 Notes

 Key Points

 Practice Questions

 Important Questions

 Summary

 Option to download notes as PDF

Personalization (Optional but Preferred)

 Let users select:

 Class (6–12)

 Subject (Physics, Chemistry, Biology, History, etc.)

 Adjust explanation depth based on class level

Extra Features

 Highlight important keywords

 Add diagrams (if possible)

 Save notes for later

 Dark mode for studying

Tone & Style:

 Very simple, clear, and beginner-friendly language

 Avoid jargon unless explained

 Focus on clarity and exam preparation

Target Users:

 School students (CBSE/NCERT)

 Especially classes 6–12

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://noet-ai.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/25d11703-4635-4bdd-8dc9-fde1bd127e36).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
