import type { TrackItem } from "../types";

export type BibleTranslation = "KJV" | "WEB";

export interface BibleBook {
  id: string;
  prefix: string;
  webPrefix: string;
  name: string;
  testament: "Old" | "New";
  chapters: number;
}

export const BIBLE_ARTWORK_URL =
  "https://archive.org/services/img/HolyBible_KJV";

export const WEB_BIBLE_ARTWORK_URL =
  "https://archive.org/services/img/WEB_201806";

export const BIBLE_BOOKS: BibleBook[] = [
  { id: "01", prefix: "01 Genesis", webPrefix: "Genesis", name: "Genesis", testament: "Old", chapters: 50 },
  { id: "02", prefix: "02 Exodus", webPrefix: "Exodus", name: "Exodus", testament: "Old", chapters: 40 },
  { id: "03", prefix: "03 Leviticus", webPrefix: "Leviticus", name: "Leviticus", testament: "Old", chapters: 27 },
  { id: "04", prefix: "04 Numbers", webPrefix: "Numbers", name: "Numbers", testament: "Old", chapters: 36 },
  { id: "05", prefix: "05 Deuteronomy", webPrefix: "Deuteronomy", name: "Deuteronomy", testament: "Old", chapters: 34 },
  { id: "06", prefix: "06 Joshua", webPrefix: "Joshua", name: "Joshua", testament: "Old", chapters: 24 },
  { id: "07", prefix: "07 Judges", webPrefix: "Judges", name: "Judges", testament: "Old", chapters: 21 },
  { id: "08", prefix: "08 Ruth", webPrefix: "Ruth", name: "Ruth", testament: "Old", chapters: 4 },
  { id: "09", prefix: "09 I Samuel", webPrefix: "1Samuel", name: "1 Samuel", testament: "Old", chapters: 31 },
  { id: "10", prefix: "10 II Samuel", webPrefix: "2Samuel", name: "2 Samuel", testament: "Old", chapters: 24 },
  { id: "11", prefix: "11 I Kings", webPrefix: "1Kings", name: "1 Kings", testament: "Old", chapters: 22 },
  { id: "12", prefix: "12 II Kings", webPrefix: "2Kings", name: "2 Kings", testament: "Old", chapters: 25 },
  { id: "13", prefix: "13 I Chronicles", webPrefix: "1Chronicles", name: "1 Chronicles", testament: "Old", chapters: 29 },
  { id: "14", prefix: "14 II Chronicles", webPrefix: "2Chronicles", name: "2 Chronicles", testament: "Old", chapters: 36 },
  { id: "15", prefix: "15 Ezra", webPrefix: "Ezra", name: "Ezra", testament: "Old", chapters: 10 },
  { id: "16", prefix: "16 Nehemiah", webPrefix: "Nehemiah", name: "Nehemiah", testament: "Old", chapters: 13 },
  { id: "17", prefix: "17 Esther", webPrefix: "Esther", name: "Esther", testament: "Old", chapters: 10 },
  { id: "18", prefix: "18 Job", webPrefix: "Job", name: "Job", testament: "Old", chapters: 42 },
  { id: "19", prefix: "19 Psalm", webPrefix: "Psalms", name: "Psalms", testament: "Old", chapters: 150 },
  { id: "20", prefix: "20 Proverbs", webPrefix: "Proverbs", name: "Proverbs", testament: "Old", chapters: 31 },
  { id: "21", prefix: "21 Ecclesiastes", webPrefix: "Ecclesiastes", name: "Ecclesiastes", testament: "Old", chapters: 12 },
  { id: "22", prefix: "22 Solomon", webPrefix: "SongOfSolomon", name: "Song of Solomon", testament: "Old", chapters: 8 },
  { id: "23", prefix: "23 Isaiah", webPrefix: "Isaiah", name: "Isaiah", testament: "Old", chapters: 66 },
  { id: "24", prefix: "24 Jeremiah", webPrefix: "Jeremiah", name: "Jeremiah", testament: "Old", chapters: 52 },
  { id: "25", prefix: "25 Lamentations", webPrefix: "Lamentations", name: "Lamentations", testament: "Old", chapters: 5 },
  { id: "26", prefix: "26 Ezekiel", webPrefix: "Ezekiel", name: "Ezekiel", testament: "Old", chapters: 48 },
  { id: "27", prefix: "27 Daniel", webPrefix: "Daniel", name: "Daniel", testament: "Old", chapters: 12 },
  { id: "28", prefix: "28 Hosea", webPrefix: "Hosea", name: "Hosea", testament: "Old", chapters: 14 },
  { id: "29", prefix: "29 Joel", webPrefix: "Joel", name: "Joel", testament: "Old", chapters: 3 },
  { id: "30", prefix: "30 Amos", webPrefix: "Amos", name: "Amos", testament: "Old", chapters: 9 },
  { id: "31", prefix: "31 Obadiah", webPrefix: "Obadiah", name: "Obadiah", testament: "Old", chapters: 1 },
  { id: "32", prefix: "32 Jonah", webPrefix: "Jonah", name: "Jonah", testament: "Old", chapters: 4 },
  { id: "33", prefix: "33 Micah", webPrefix: "Micah", name: "Micah", testament: "Old", chapters: 7 },
  { id: "34", prefix: "34 Nahum", webPrefix: "Nahum", name: "Nahum", testament: "Old", chapters: 3 },
  { id: "35", prefix: "35 Habakkuk", webPrefix: "Habakkuk", name: "Habakkuk", testament: "Old", chapters: 3 },
  { id: "36", prefix: "36 Zephaniah", webPrefix: "Zephaniah", name: "Zephaniah", testament: "Old", chapters: 3 },
  { id: "37", prefix: "37 Haggai", webPrefix: "Haggai", name: "Haggai", testament: "Old", chapters: 2 },
  { id: "38", prefix: "38 Zechariah", webPrefix: "Zechariah", name: "Zechariah", testament: "Old", chapters: 14 },
  { id: "39", prefix: "39 Malachi", webPrefix: "Malachi", name: "Malachi", testament: "Old", chapters: 4 },
  { id: "40", prefix: "40 Matthew", webPrefix: "Matthew", name: "Matthew", testament: "New", chapters: 28 },
  { id: "41", prefix: "41 Mark", webPrefix: "Mark", name: "Mark", testament: "New", chapters: 16 },
  { id: "42", prefix: "42 Luke", webPrefix: "Luke", name: "Luke", testament: "New", chapters: 24 },
  { id: "43", prefix: "43 John", webPrefix: "John", name: "John", testament: "New", chapters: 21 },
  { id: "44", prefix: "44 Acts", webPrefix: "Acts", name: "Acts", testament: "New", chapters: 28 },
  { id: "45", prefix: "45 Romans", webPrefix: "Romans", name: "Romans", testament: "New", chapters: 16 },
  { id: "46", prefix: "46 I Corinthians", webPrefix: "1Corinthians", name: "1 Corinthians", testament: "New", chapters: 16 },
  { id: "47", prefix: "47 II Corinthians", webPrefix: "2Corinthians", name: "2 Corinthians", testament: "New", chapters: 13 },
  { id: "48", prefix: "48 Galatians", webPrefix: "Galatians", name: "Galatians", testament: "New", chapters: 6 },
  { id: "49", prefix: "49 Ephesians", webPrefix: "Ephesians", name: "Ephesians", testament: "New", chapters: 6 },
  { id: "50", prefix: "50 Philippians", webPrefix: "Philippians", name: "Philippians", testament: "New", chapters: 4 },
  { id: "51", prefix: "51 Colossians", webPrefix: "Colossians", name: "Colossians", testament: "New", chapters: 4 },
  { id: "52", prefix: "52 I Thessalonians", webPrefix: "1Thessalonians", name: "1 Thessalonians", testament: "New", chapters: 5 },
  { id: "53", prefix: "53 II Thessalonians", webPrefix: "2Thessalonians", name: "2 Thessalonians", testament: "New", chapters: 3 },
  { id: "54", prefix: "54 I Timothy", webPrefix: "1Timothy", name: "1 Timothy", testament: "New", chapters: 6 },
  { id: "55", prefix: "55 II Timothy", webPrefix: "2Timothy", name: "2 Timothy", testament: "New", chapters: 4 },
  { id: "56", prefix: "56 Titus", webPrefix: "Titus", name: "Titus", testament: "New", chapters: 3 },
  { id: "57", prefix: "57 Philemon", webPrefix: "Philemon", name: "Philemon", testament: "New", chapters: 1 },
  { id: "58", prefix: "58 Hebrews", webPrefix: "Hebrews", name: "Hebrews", testament: "New", chapters: 13 },
  { id: "59", prefix: "59 James", webPrefix: "James", name: "James", testament: "New", chapters: 5 },
  { id: "60", prefix: "60 I Peter", webPrefix: "1Peter", name: "1 Peter", testament: "New", chapters: 5 },
  { id: "61", prefix: "61 II Peter", webPrefix: "2Peter", name: "2 Peter", testament: "New", chapters: 3 },
  { id: "62", prefix: "62 I John", webPrefix: "1John", name: "1 John", testament: "New", chapters: 5 },
  { id: "63", prefix: "63 II John", webPrefix: "2John", name: "2 John", testament: "New", chapters: 1 },
  { id: "64", prefix: "64 III John", webPrefix: "3John", name: "3 John", testament: "New", chapters: 1 },
  { id: "65", prefix: "65 Jude", webPrefix: "Jude", name: "Jude", testament: "New", chapters: 1 },
  { id: "66", prefix: "66 Revelation", webPrefix: "Revelation", name: "Revelation", testament: "New", chapters: 22 },
];

export function getBibleChapterTracks(
  book: BibleBook,
  translation: BibleTranslation = "KJV"
): TrackItem[] {
  const tracks: TrackItem[] = [];
  for (let ch = 1; ch <= book.chapters; ch++) {
    const chStr = String(ch).padStart(3, "0");
    if (translation === "WEB") {
      const webFile =
        book.chapters === 1
          ? `${book.webPrefix}.mp3`
          : `${book.webPrefix}${ch}.mp3`;
      tracks.push({
        videoId: `web_${book.id}_${chStr}`,
        title: `${book.name} Chapter ${ch}`,
        artist: "World English Bible (Public Domain)",
        album: `${book.testament} Testament`,
        thumbnail: WEB_BIBLE_ARTWORK_URL,
        audioUrl: `https://archive.org/download/WEB_201806/${encodeURIComponent(webFile)}`,
      });
    } else {
      const fileName = `${book.prefix} ${chStr}.mp3`;
      tracks.push({
        videoId: `kjv_${book.id}_${chStr}`,
        title: `${book.name} Chapter ${ch}`,
        artist: "KJV Audio Bible (Public Domain)",
        album: `${book.testament} Testament`,
        thumbnail: BIBLE_ARTWORK_URL,
        audioUrl: `https://archive.org/download/HolyBible_KJV/${encodeURIComponent(fileName)}`,
      });
    }
  }
  return tracks;
}
