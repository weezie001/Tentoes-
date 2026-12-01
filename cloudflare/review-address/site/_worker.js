export default {
  fetch(request, env) {
    return env.TENTOES_REVIEW.fetch(request);
  }
};
