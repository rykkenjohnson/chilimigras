# For the future

Ideas and tasks to come back to.

## Notes and to-dos

- **Import from a Perseus link** — paste a Perseus link and the site imports that text. Needs an automatic copyright check and default catalog details.
- **Rebuild data from the script** — keep `data/` out of git and regenerate it with the import script when publishing. Worth discussing with Perseus's creator if we're in touch.
- **Compress the text files** — `data/texts/` is 52 MB, and the built site (`web/out/`) is 258 MB. Shrink both before the site goes live.
- **AI disclosure** — add to the site: "This site was developed using artificial intelligence. For more information on how we use AI, feel free to reach out to info@chilimigras.com."
- **U or V in Latin** — check with Eleanor whether Latin texts should print "u" or "v" (Perseus's *Agricola* uses "v", as in "virorvm").
- **Word and sentence highlighting** — in the reader, highlight sentences and words or phrases on hover. Clicking one shows its definition and where it's used in other texts. Include a setting to turn highlighting off.
- **Word matching across languages** — link each Greek or Latin word to its English word(s) so the word highlight shows on both sides. Free options: Ugarit or Alpheios alignments where they exist (few), or local models (SimAlign). Paid option: Claude, a few dollars per long work, run once.
- **Explore panel** — a reader panel with Introduction, Debates, and Themes tabs for the current page, plus margin markers on passages that have notes. Content lives in Markdown in `content/` (intros, notes on passage ranges such as `17a-18a.md` tagged with type and themes, and theme pages), with a web editor such as Sveltia CMS later. Sources: our own writing, public-domain commentaries (such as Jebb on Sophocles), Wikipedia with credit, and reviewed AI drafts. Debate entries give the question, the main positions with citations, key passages, and further reading.
- **Timeline** — either add scroll bars to a timeline or make a page with just a timeline of the texts, including details on how each one is dated.
- **"Learn more" pages for filters** — a short introduction page for each filter option (traditions, eras, genres, subjects, and stages). Each page ends by inviting readers back to the matching texts, or on to curricula and related topics.

## Site plan

From the original overview. Items already built (the archive, filters, side-by-side reader, and menu) are left out.

### Audiences

- **Teachers and tutors** — ready-to-use plans they can adapt, printables, and class tracking.
- **Homeschool families** — full-year plans, schedules, record-keeping, and help for non-expert parents.
- **Self-taught learners** — a guided path, what to read next, and ways to check understanding.
- **Student researchers** — precise citations, cross-text search, scholarly notes, and citation export.
- **Casual explorers** — an easy way in: one topic, one passage, about 15 minutes.

### Archive

- **More sources** — Wikisource, Project Gutenberg, Standard Ebooks, The Latin Library, and LibriVox audio. Check that each translation is public domain, not just the original.
- **More eras** — Patristic, Medieval, Renaissance, and Early Modern texts.
- **More filters** — reading length, facing translation available, "great ideas" themes (justice, virtue, the soul), and Great Books lists.
- **Text extras** — synopsis, historical context, characters and terms, key passages, discussion questions, and related texts.

### Reading and research

- **Passage links** — a web address for every cited passage, such as `/plato/apology/17a`.
- **Word lookup** — click a Greek or Latin word to see its meaning and grammar.
- **Themes index** — passages on one theme from many authors, side by side.
- **Reading map** — which texts build on which, with suggestions for what to read next.
- **Map** — places linked to texts, alongside the timeline.
- **Glossary** — one entry per person, place, god, or term, linked from every text.
- **Layered notes** — scholarly, personal, and class notes on the same text.
- **Notes and highlights** — personal notes saved to an account.
- **Search inside texts** — find a phrase or theme across all texts.
- **Citation export** — send citations to tools like Zotero.

### Teaching

- **Lesson plan library** — plans and syllabi by stage and subject that teachers can copy and edit.
- **Assessments** — quizzes, essay prompts, rubrics, and oral-exam questions.
- **Printable handouts.**
- **Discussion guide builder** — pick a text and stage; get questions, a leader's guide, and an exit ticket.
- **Classical writing exercises** — the 14 progymnasmata, with examples from the archive.
- **Logic practice** — check arguments for validity and spot fallacies in real passages.
- **Memory work** — flashcards for vocabulary, grammar, dates, and passages.
- **Copywork and dictation sheets** — printable handwriting pages from any passage.
- **Narration prompts** — "tell it back" prompts for younger students.
- **Latin and Greek starter course** — grammar tables and vocabulary from the archive's texts.

### Classes and planning

- **Class workspace** — assign readings, track progress, and share notes.
- **Year planner** — turn a syllabus into a calendar and log hours for homeschool records.
- **Reading groups** — move through a text at a set pace, with discussion for each section.

### Casual visitors

- **Daily reading** — one passage, a little context, and one question.
- **Topic samplers** — short paths like "Tragedy in 5 readings."
- **Audio read-along** — recordings that highlight the text as it's read.

### About page

- **Content** — mission, what a classical education is, why it matters, and a "Start here" for each audience.

### Maybe

- **AI tutor** — quotes only from the archive and answers mostly with questions. Clearly labeled and easy to turn off.
- **Contributor review** — teachers and scholars submit synopses and plans, and others review them before publishing.

### Build order

1. **Foundation** — passage links, synopses, search, and the About page, all without accounts.
2. **Teacher basics** — lesson plans, discussion guides, and handouts.
3. **Accounts** — notes, reading paths, memory work, and progress.
4. **Classes and community** — class workspace, year planner, reading groups, and contributor review.
5. **Advanced** — word lookup, themes index, reading map, and AI tutor.
