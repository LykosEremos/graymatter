((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.archiveFacetCounts = api;
})(globalThis, () => {
  const countTopicFacet = (posts, state, candidateTopic) => {
    return posts.filter(post => {
      if (state.year && !post.date.startsWith(`${state.year}-`)) return false;
      const postTopics = new Set((post.categories || []).map(category => category.slug));
      return postTopics.has(candidateTopic);
    }).length;
  };
  return { countTopicFacet };
});
