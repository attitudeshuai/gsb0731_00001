export type OpScope = 'canvas' | 'mindmap'

export interface BroadcastPayload {
  scope: OpScope
  action: string
  [key: string]: any
}
