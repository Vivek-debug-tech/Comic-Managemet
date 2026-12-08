/**
 * audioMapper: simple helper to find audio track by page number
 * mappings: array of { trackId, start_page, end_page, single_page }
 */
function findTrackForPage(mappings, pageNumber) {
  if (!mappings || mappings.length === 0) return null;
  for (const m of mappings) {
    if (m.single_page) {
      if (m.start_page === pageNumber) return m;
    } else {
      if (m.start_page <= pageNumber && m.end_page >= pageNumber) return m;
    }
  }
  return null;
}

module.exports = { findTrackForPage };
