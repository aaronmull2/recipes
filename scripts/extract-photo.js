// Saves the food photo from a recipe PDF, as .png or .jpg depending on how the PDF stores it.
// Usage: node scripts/extract-photo.js "pdfs/SOME RECIPE.pdf" data/photos/some-recipe
const fs = require('fs');
const zlib = require('zlib');
const [, , input, output] = process.argv;
const pdf = fs.readFileSync(input);
const text = pdf.toString('latin1');

// Find colour pictures, leaving out the logo (always 1598 x 288).
const pattern = /<<\/Type \/XObject\s*\/Subtype \/Image\s*\/Width (\d+)\s*\/Height (\d+)([\s\S]{0,300}?)\/Length (\d+)>>\s*stream\r?\n/g;
const photos = [...text.matchAll(pattern)].filter(m => m[3].includes('ICCBased') && !(m[1] === '1598' && m[2] === '288')).sort((a, b) => b[2] - a[2]);
if (!photos.length) {
  console.log('No photo in ' + input);
  process.exit(1);
}
const [all, w, h, , length] = photos[0];
const [width, height] = [+w, +h];
const start = photos[0].index + all.length;
if (photos[0][3].includes('DCTDecode')) { // already a JPEG
  fs.writeFileSync(output + '.jpg', pdf.subarray(start, start + +length));
  console.log(output + '.jpg', width + 'x' + height);
  process.exit();
}
const pixels = zlib.inflateSync(pdf.subarray(start, start + +length));
if (pixels.length !== width * height * 3) throw new Error('Unexpected photo format in ' + input);

const rows = Buffer.alloc(height * (width * 3 + 1));
for (let y = 0; y < height; y++) pixels.copy(rows, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(zlib.crc32(body), body.length + 4);
  return out;
};
const header = Buffer.alloc(13);
header.writeUInt32BE(width, 0);
header.writeUInt32BE(height, 4);
header.set([8, 2, 0, 0, 0], 8);
fs.writeFileSync(output + '.png', Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0)),
]));
console.log(output + '.png', width + 'x' + height);
