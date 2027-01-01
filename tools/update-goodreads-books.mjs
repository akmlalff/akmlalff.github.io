import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const shelf = "https://www.goodreads.com/review/list/118685087-akmal-aliff?shelf=read";
const grid = "https://www.goodreads.com/review/grid_widget/118685087?cover_size=&hide_link=&hide_title=&num_books=20&order=&shelf=&sort=&widget_id=1798782422";
const custom = "https://www.goodreads.com/review/custom_widget/118685087.Akmal's%20bookshelf:%20read?cover_position=&cover_size=&num_books=5&order=&shelf=&sort=&widget_bg_transparent=";
const output = resolve(process.env.BOOKS_OUTPUT_FILE || "books/books.json");

function decode(value) {
  return value.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

async function widget(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error("Goodreads returned HTTP " + response.status);
  // Read the widget's HTML string as data without executing third-party JavaScript.
  const text = await response.text();
  const html = text.match(/var widget_code = '((?:\\.|[^'\\])*)'/)?.[1];
  if (!html || !html.includes("118685087-akmal-aliff?shelf=read")) {
    throw new Error("Goodreads did not return the expected Read shelf.");
  }
  return html.replace(/\\n/g, "\n").replace(/\\(["'/\\])/g, "$1");
}

function parseGrid(html, previous, authors) {
  const books = [];
  const seen = new Set();
  for (const row of html.matchAll(/<div class="gr_grid_book_container">([\s\S]*?)<\/div>/g)) {
    const id = row[1].match(/href="https:\/\/www\.goodreads\.com\/review\/show\/(\d+)/)?.[1];
    const title = row[1].match(/title="([^"]+)"/)?.[1];
    const image = row[1].match(/src="(https:\/\/i\.gr-assets\.com\/[^"]+)"/)?.[1];
    if (!id || !title || !image || seen.has(id)) throw new Error("Incomplete Goodreads book data.");
    seen.add(id);
    const old = previous.get(id);
    const cover = image.replace(/\._S[XY]\d+_\./, ".");
    books.push({
      title: decode(title),
      author: authors.get(id) || old?.author || "",
      year: old?.year || "",
      rating: old?.rating || "",
      averageRating: old?.averageRating || "",
      link: "https://www.goodreads.com/review/show/" + id,
      cover,
      thumbnail: image
    });
  }
  if (!books.length) throw new Error("Goodreads returned an empty shelf. Keeping saved books.");
  return books;
}

function parseAuthors(html) {
  const authors = new Map();
  for (const row of html.split('class="gr_custom_each_container_"').slice(1)) {
    const id = row.match(/\/review\/show\/(\d+)/)?.[1];
    const name = row.match(/href="https:\/\/www\.goodreads\.com\/author\/show\/[^"]+">([^<]+)<\/a>/)?.[1];
    if (id && name) authors.set(id, decode(name));
  }
  return authors;
}

const stored = JSON.parse(await readFile("books/books.json", "utf8"));
const previous = new Map(stored.books.map(book => [book.link.match(/\/review\/show\/(\d+)/)?.[1], book]));
const [html, details] = await Promise.all([
  widget(grid),
  widget(custom).catch(() => "")
]);
const books = parseGrid(html, previous, parseAuthors(details));
await mkdir(dirname(output), { recursive: true });
await writeFile(output + ".tmp", JSON.stringify({ source: shelf, books }, null, 2) + "\n");
await rename(output + ".tmp", output);
console.log("Updated Goodreads shelf with " + books.length + " books.");
