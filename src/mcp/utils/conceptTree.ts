import type { ConceptInfo } from "./projectConfigAdapter";

export interface ConceptTreeNode {
  iri: string;
  prefLabels: string[];
  altLabels: string[];
  narrower: ConceptTreeNode[];
}

/**
 * Builds a hierarchical tree structure from a list of concepts, based on their broader relationships.
 * Concepts without broader concepts are treated as roots.
 */
export function buildConceptTree(concepts: ConceptInfo[]): ConceptTreeNode[] {
  const byIri = new Map(concepts.map((c) => [c.iri, c]));

  const children = new Map<string, string[]>();

  for (const concept of concepts) {
    for (const parent of concept.broader) {
      if (!byIri.has(parent)) continue;
      if (!children.has(parent)) children.set(parent, []);
      children.get(parent)!.push(concept.iri);
    }
  }

  const placed = new Set<string>();

  const build = (iri: string, path: Set<string>): ConceptTreeNode => {
    const { prefLabels, altLabels } = byIri.get(iri)!;
    placed.add(iri);
    const below = new Set(path).add(iri);

    return {
      iri,
      prefLabels,
      altLabels,
      narrower: (children.get(iri) ?? [])
        .filter((child) => !below.has(child))
        .map((child) => build(child, below)),
    };
  };

  const roots = concepts
    .filter((c) => !c.broader.some((b) => byIri.has(b)))
    .map((c) => build(c.iri, new Set()));

  for (const concept of concepts) {
    if (!placed.has(concept.iri)) roots.push(build(concept.iri, new Set()));
  }

  return roots;
}
