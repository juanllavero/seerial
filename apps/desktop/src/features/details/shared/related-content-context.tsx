import { createContext, use } from 'react';

interface RelatedContentContextValue {
  navigateToRelated: () => void;
  hasRelatedContent: boolean;
  /** The related page is the one on screen: what is behind must not take the focus. */
  isRelatedVisible: boolean;
}

const RelatedContentContext = createContext<RelatedContentContextValue>({
  navigateToRelated: () => {},
  hasRelatedContent: false,
  isRelatedVisible: false,
});

export function useRelatedContent() {
  return use(RelatedContentContext);
}

export default RelatedContentContext;
