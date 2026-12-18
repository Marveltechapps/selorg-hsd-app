'use strict';

// CommonJS port of decode-uri-component@0.5.1 (GHSA-vcc3-ghjq-m6fr / GHSA-qr28-fpjm-wq7f).
// Upstream 0.5.1 is ESM-only; React Navigation 6 / query-string@7 require() this package.

const token = '%[a-f0-9]{2}';
const multiMatcher = new RegExp('(' + token + ')+', 'gi');
const hexPair = /^[a-f\d]{2}$/i;

function parsePercentByte(input, position) {
  if (input.codePointAt(position) !== 37 || position + 3 > input.length) {
    return;
  }

  const digits = input.slice(position + 1, position + 3);

  if (!hexPair.test(digits)) {
    return;
  }

  return {byte: Number.parseInt(digits, 16), next: position + 3};
}

function utf8SequenceLength(byte) {
  if (byte <= 0x7f) {
    return 1;
  }

  if (byte >= 0xc2 && byte <= 0xdf) {
    return 2;
  }

  if (byte >= 0xe0 && byte <= 0xef) {
    return 3;
  }

  if (byte >= 0xf0 && byte <= 0xf4) {
    return 4;
  }

  return 0;
}

function isContinuationByte(byte) {
  return byte >= 0x80 && byte <= 0xbf;
}

function decode(input) {
  try {
    return decodeURIComponent(input);
  } catch (_error) {
    let output = '';
    let position = 0;

    while (position < input.length) {
      if (input.codePointAt(position) !== 37) {
        output += input.charAt(position);
        position++;
        continue;
      }

      const firstByte = parsePercentByte(input, position);

      if (!firstByte) {
        output += input.charAt(position);
        position++;
        continue;
      }

      const sequenceLength = utf8SequenceLength(firstByte.byte);

      if (sequenceLength === 0) {
        const pair = input.slice(position, position + 6);

        if (pair === '%FE%FF' || pair === '%FF%FE') {
          output += '\uFFFD\uFFFD';
          position += 6;
          continue;
        }

        output += input.slice(position, position + 3);
        position += 3;
        continue;
      }

      let end = firstByte.next;
      let validSequence = true;

      for (let index = 1; index < sequenceLength; index++) {
        const nextByte = parsePercentByte(input, end);

        if (!nextByte || !isContinuationByte(nextByte.byte)) {
          validSequence = false;
          break;
        }

        end = nextByte.next;
      }

      if (validSequence) {
        const encodedSequence = input.slice(position, end);

        try {
          output += decodeURIComponent(encodedSequence);
          position = end;
          continue;
        } catch (_decodeError) {
          // Invalid UTF-8 despite correct structure — emit the first byte literally.
        }
      }

      const literal = input.slice(position, position + 3);
      output += literal === '%C2' ? '\uFFFD' : literal;
      position += 3;
    }

    return output;
  }
}

function customDecodeURIComponent(input) {
  return input.replace(multiMatcher, function (run) {
    return decode(run);
  });
}

function decodeUriComponent(encodedURI) {
  if (typeof encodedURI !== 'string') {
    throw new TypeError(
      'Expected `encodedURI` to be of type `string`, got `' + typeof encodedURI + '`',
    );
  }

  try {
    return decodeURIComponent(encodedURI);
  } catch (_error) {
    return customDecodeURIComponent(encodedURI);
  }
}

module.exports = decodeUriComponent;
