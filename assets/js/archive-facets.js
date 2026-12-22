((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.archiveFacetCounts = api;
})(globalThis, () => {
  const countSeriesFacet = (posts, state, candidateSeries) => {
    return posts.filter(post => {
      if (state.year && !post.date.startsWith(`${state.year}-`)) return false;
      return post.series?.slug === candidateSeries;
    }).length;
  };
  const countTagFacet = (posts, state, candidateTag) => {
    return posts.filter(post => {
      if (state.year && !post.date.startsWith(`${state.year}-`)) return false;
      if (state.series && post.series?.slug !== state.series) return false;
      const postTags = new Set((post.tags || []).map(tag => tag.slug));
      return postTags.has(candidateTag);
    }).length;
  };
  return { countSeriesFacet, countTagFacet };
});
