const activeStreams = new Map();

function buildStreamKey(documentId, userId) {
  return `${String(documentId)}:${String(userId)}`;
}

function registerActiveStream({ documentId, userId, stream, res, accessType }) {
  const key = buildStreamKey(documentId, userId);
  if (!activeStreams.has(key)) {
    activeStreams.set(key, new Set());
  }

  const entry = { stream, res, accessType };
  activeStreams.get(key).add(entry);

  return () => {
    const set = activeStreams.get(key);
    if (set) {
      set.delete(entry);
      if (set.size === 0) {
        activeStreams.delete(key);
      }
    }
  };
}

function abortActiveStreams(documentId, userId, options = {}) {
  const key = buildStreamKey(documentId, userId);
  const set = activeStreams.get(key);
  if (!set || set.size === 0) {
    return 0;
  }

  let abortedCount = 0;
  for (const entry of set) {
    if (options.accessType && entry.accessType !== options.accessType) {
      continue;
    }

    try {
      if (entry.stream && typeof entry.stream.destroy === 'function') {
        entry.stream.destroy(new Error('Access revoked during stream'));
      }
      if (entry.res && !entry.res.writableEnded) {
        entry.res.destroy();
      }
      abortedCount += 1;
    } catch {
      // Best-effort termination of in-flight stream
    }
  }

  if (!options.accessType) {
    activeStreams.delete(key);
  }

  return abortedCount;
}

module.exports = {
  registerActiveStream,
  abortActiveStreams,
};
