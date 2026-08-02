import 'fabric'

declare module 'fabric' {
  interface FabricObject {
    objectId?: string
    objectType?: string
    locked?: boolean
    stickyColor?: string
    _restored?: boolean
    mindmapNodeId?: string
    mindmapEdge?: boolean
  }

  interface SerializedObjectProps {
    objectId?: string
    objectType?: string
    locked?: boolean
    stickyColor?: string
  }
}
