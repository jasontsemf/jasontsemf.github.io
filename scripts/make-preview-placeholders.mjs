import { mkdir, writeFile } from "node:fs/promises";
import { crc32, deflateSync } from "node:zlib";

const output = new URL("../public/images/projects/placeholders/", import.meta.url);
const width = 1600;
const height = 1000;

function chunk(type, data) {
    const bytes = Buffer.alloc(data.length + 12);
    bytes.writeUInt32BE(data.length);
    bytes.write(type, 4);
    data.copy(bytes, 8);
    bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4);
    return bytes;
}

function solidPng(rgb) {
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width);
    header.writeUInt32BE(height, 4);
    header[8] = 8;
    header[9] = 2; // RGB
    const row = Buffer.alloc(1 + width * 3);
    row.fill(Buffer.from(rgb), 1); // Leave the PNG filter byte at zero.
    return Buffer.concat([
        Buffer.from("89504e470d0a1a0a", "hex"),
        chunk("IHDR", header),
        chunk("IDAT", deflateSync(Buffer.alloc(row.length * height, row))),
        chunk("IEND", Buffer.alloc(0))
    ]);
}

await mkdir(output, { recursive: true });
await writeFile(new URL("mint.png", output), solidPng([218, 228, 223]));
await writeFile(new URL("salt-stone.png", output), solidPng([230, 224, 218]));
