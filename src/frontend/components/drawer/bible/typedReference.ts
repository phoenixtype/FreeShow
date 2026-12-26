// The search box finds "John 3:16" and "joh 3:16". People also type "jn 3 16", "phil 4 13",
// "john 3 v 16" and "first john chapter 4 verse 8": those are written out here first.

interface NamedBook {
    number: number | string
    name: string
}

// by book number: short names that are not the start of the full name, or start two books
const SHORT_NAMES: Record<number, string> = {
    1: "gn",
    3: "le lv",
    4: "nm nb",
    5: "dt",
    6: "jsh",
    7: "jdg jdgs jg",
    8: "rth",
    9: "1sm",
    10: "2sm",
    11: "1kgs 1kg",
    12: "2kgs 2kg",
    18: "jb",
    19: "ps psm pss pslm",
    20: "prv",
    21: "qoh",
    22: "sos canticles",
    24: "jr",
    26: "ezk",
    27: "dn",
    29: "jl",
    32: "jnh",
    33: "mc",
    35: "hb",
    36: "zp",
    37: "hg",
    38: "zc",
    39: "ml",
    40: "mt matt",
    41: "mk mrk mr",
    42: "lk",
    43: "jn jhn",
    45: "rm",
    46: "1cor",
    47: "2cor",
    50: "phil php pp",
    57: "phm pm philem",
    59: "jas jm",
    60: "1pt",
    61: "2pt",
    62: "1jn 1jhn",
    63: "2jn 2jhn",
    64: "3jn 3jhn",
    65: "jud",
    66: "rv revelations"
}
const BOOK_OF: Record<string, number> = Object.fromEntries(Object.entries(SHORT_NAMES).flatMap(([book, names]) => names.split(" ").map((name) => [name, Number(book)])))

const plain = (name: string) =>
    name
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .replace(/[\s.]/g, "")
        .toLowerCase()

export function readTypedReference(typed: string, books: NamedBook[]): string {
    // more than one passage has its own reader
    if (typed.includes(";") || !/\d/.test(typed.replace(/^\s*\d/, ""))) return typed

    const written = typed
        .replace(/^(\s*\d?[^\d]*\p{L})(?=\d)/u, "$1 ")
        .replace(/^\s*(?:first|1st)\s+(?=\p{L})/iu, "1 ")
        .replace(/^\s*(?:second|2nd)\s+(?=\p{L})/iu, "2 ")
        .replace(/^\s*(?:third|3rd)\s+(?=\p{L})/iu, "3 ")
        .replace(/(\p{L}\.?)\s+(?:chapter|chap|ch)\.?\s*(?=\d)/iu, "$1 ")
        .replace(/(\d)\s*[:.,]?\s*(?:verses|verse|vv|vs|v)\.?\s*(?=\d)/iu, "$1:")
        .replace(/(\d)\s*(?:[-–—]|\bto\b)\s*(?=\d)/giu, "$1-")
        .replace(/(\d)\s*:\s*(?=\d)/g, "$1:")

    const parts = written.match(/^(\s*\d?\s*\p{L}[^\d]*?)\s+(\d+)(?:(\s+|[:.,])(\d.*))?$/u)
    if (!parts) return written

    const [, name, chapter, divider, verses] = parts
    const rest = verses ? `${chapter}${divider.trim() || ":"}${verses}` : written.slice(written.indexOf(chapter, name.length))
    return `${fullName(name, books)} ${rest}`
}

function fullName(name: string, books: NamedBook[]) {
    const short = plain(name)
    const starting = books.filter((book) => plain(book.name).startsWith(short))
    const number = BOOK_OF[short]
    if (starting.length === 1 || !number) return name
    return books.find((book) => Number(book.number) === number)?.name || name
}
