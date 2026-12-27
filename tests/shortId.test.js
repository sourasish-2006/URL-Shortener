const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { generateShortId, BASE62_ALPHABET } = require("../utils/shortId");

describe("generateShortId", () => {
    it("generates a 7-character Base62 ID by default", () => {
        const id = generateShortId();
        assert.equal(id.length, 7);
        assert.match(id, /^[0-9a-zA-Z]{7}$/);
    });

    it("supports custom lengths", () => {
        const id = generateShortId(12);
        assert.equal(id.length, 12);
        assert.match(id, /^[0-9a-zA-Z]{12}$/);
    });

    it("uses only characters from BASE62_ALPHABET and produces varied IDs", () => {
        const alphabetSet = new Set(BASE62_ALPHABET);
        const ids = new Set();

        for (let i = 0; i < 500; i++) {
            const id = generateShortId();
            for (const ch of id) {
                assert.equal(alphabetSet.has(ch), true, `Unexpected character: ${ch}`);
            }
            ids.add(id);
        }

        assert.equal(ids.size, 500);
    });
});
