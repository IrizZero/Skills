# Where words-en.txt comes from

`words-en.txt` holds 82,834 English words, one per line, the most common first.

It is derived from `frequency_dictionary_en_82_765.txt` of the SymSpell library
(https://github.com/wolfgarbe/SymSpell, MIT License, Copyright (c) Wolf Garbe),
downloaded on 2026-12-03 (1,332,881 bytes).
The derivation sorts the lines by their count, largest first, and keeps the word only.

SymSpell's README says the list was built by intersecting Google Books Ngram data
(Creative Commons Attribution 3.0) with the SCOWL word lists, keeping the words found in both.
