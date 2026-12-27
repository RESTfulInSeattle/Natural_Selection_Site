// CloudFront Function (viewer-response) — cloudfront-js-2.0
// Attaches `Content-Disposition: attachment; filename="..."` when `?download=1` is present
// so cross-origin MP3 mixes, album tracks, and HD MP4 videos download cleanly with one click
// while preserving inline `HTTP 206 Partial Content` streaming for `<audio>` and `<video>` players.

function sanitizeFilename(raw) {
  if (!raw) return 'natural-selection-media';
  var decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch (e) {
    decoded = raw;
  }
  return decoded.replace(/["\\\r\n;]/g, '').trim() || 'natural-selection-media';
}

function handler(event) {
  var request = event.request;
  var response = event.response;
  var qs = request.querystring || {};

  if (qs.download && qs.download.value === '1') {
    var fallbackName = request.uri ? request.uri.split('/').pop() : 'download';
    var requestedName = qs.filename && qs.filename.value ? qs.filename.value : fallbackName;
    var cleanName = sanitizeFilename(requestedName);
    var encodedUtf8 = encodeURIComponent(cleanName);

    response.headers['content-disposition'] = {
      value: 'attachment; filename="' + cleanName + '"; filename*=UTF-8\'\'' + encodedUtf8
    };
  }

  return response;
}
