const crypto = require("crypto");

const BASE62_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function generateShortId(length = 7) {
    let id = "";
    for (let i = 0; i < length; i++) {
        id += BASE62_ALPHABET[crypto.randomInt(0, BASE62_ALPHABET.length)];
    }
    return id;
}

module.exports = {
    generateShortId,
    BASE62_ALPHABET,
};
