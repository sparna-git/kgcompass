# KGCompass

KGCompass is the "MCP-over-SPARQL" server: it lets an AI agent find its way in a knowledge graph it does not know, through the [Model Context Protocol](https://modelcontextprotocol.io). `schema_overview` is the map, `discover_nodeshapes` is the detailed terrain, `reconcile_entities` marks the landmarks, and `query_sparql` runs the final query.

Each knowledge graph is a project of the config file: a SPARQL endpoint, the SHACL shapes that describe it, and the way its entities are reconciled.

## Running locally

1. `npm install`
2. Check the projects declared in `config/config.yaml`
3. `npm start`
4. Connect an MCP client to `http://localhost:3001/mcp/<projectKey>` (Streamable HTTP)

The port comes from the `PORT` environment variable and defaults to 3001. A `.env` file is read if there is one.

The config file is the one given by `--config=` in the `start` script. The paths written in it are relative to the directory the server is started from, so start it from the root of the project.

## Tools

For a project named `ep`, the server exposes `ep_schema_overview`, `ep_get_few_shots`, `ep_discover_nodeshapes`, `ep_reconcile_entities` and `ep_query_sparql`. It also exposes a `healthcheck` tool and a `sparql-query-guide` prompt.

A project that lists `conceptSchemes` also gets `<project>_list_concepts`, which returns every concept of one of these vocabularies with its IRI and its labels. The project without that list has no such tool. Each vocabulary is read once from the endpoint, then kept in memory until the server restarts.

In `discover_nodeshapes`, a property whose `sh:node` points to a shape with a `skos:inScheme` property and a `sh:hasValue` gets a `vocabulary` field with the IRI of that vocabulary, in place of the shape in `targetShape`.

## Config file

```yaml
log:
  level: info # optional
projects:
  my-project: # projectKey
    shacl: ./config/my-project/shapes.ttl # SHACL file
    sparqlEndpoint: https://example.org/sparql
    reconciliation:
      implementation: LunrReconcileService # service of reconciliation
      indexCachePath: ./cache/my-project/lunr-index.json # cache index file
```

| Key              | Role                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `shacl`          | The SHACL files that describe the graph. Several paths are separated by spaces.                                          |
| `sparqlEndpoint` | The endpoint the queries are sent to.                                                                                    |
| `useCases`       | Optional. The rows (`title`, `entryPoint`, `joins`) of the use case table in the schema overview.                        |
| `fewShotsFile`   | Optional. A JSON file of `question` and `sparql` pairs, returned by `get_few_shots`.                                     |
| `conceptSchemes` | Optional. The IRIs of the controlled vocabularies (`skos:ConceptScheme`) that `list_concepts` returns the concepts of.   |
| `reconciliation` | Optional. One service, or a list of services tried in order until one returns candidates.                                |

The reconciliation services, to put in `implementation` (see [Reconciliation](#reconciliation)):

- `SparqlReconcileService`: exact match on the labels, with SPARQL queries. Used when `reconciliation` is absent.
- `SparqlReconcileServiceV13`: the same, for the v13 structure of the Sparnatural queries.
- `LunrReconcileService`: prefix and fuzzy search in a Lunr index, built from the queries listed in `sparqlQueries`.
- `LuceneGraphDBReconcileService`: search through a Lucene connector of GraphDB, named by `luceneIndexName`.
- `IsidoreApiReconcileService`: calls the suggest API of ISIDORE.

They accept `cacheSize` and `maxResults`, except the last one. They all accept `shaclTypes`: the values accepted by the `type` parameter of `reconcile_entities`, the IRIs of all the NodeShapes by default. When `reconciliation` is a list, the tool accepts the `shaclTypes` of all its services.

### Lunr index

The first start builds the index from the SPARQL endpoint and saves it in the file given by `indexCachePath`. The next starts load that file instead of building the index again. Delete it, or run `npx kgreconcile index --force`, to rebuild the index.

## Reconciliation

The reconciliation services come from the [kgreconcile](https://github.com/sparna-git/kgreconcile) package, which also gives a command line to reconcile labels or build the Lunr index of a project without starting the server:

```sh
npx kgreconcile index --config=config/config.yaml --project=ep
npx kgreconcile reconcile "Roberta Metsola" --config=config/config.yaml --project=ep
```

Until kgreconcile is published, KGCompass installs it from a local copy, next to this one:

```sh
npm pack                                          # in kgreconcile, writes kgreconcile-0.1.0.tgz
npm install ../kgreconcile/kgreconcile-0.1.0.tgz  # in kgcompass
```

Run both commands again after a change in kgreconcile.
