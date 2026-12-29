import { useCallback, useEffect, useRef } from 'react'
import { createDiorama } from '../game/diorama.js'
import GameCanvas from './GameCanvas.jsx'

export default function Diorama({ id, proposed, onReport }) {
  const model = useRef(null)
  const latest = useRef({ id, proposed, onReport })

  const create = useCallback((canvas) => {
    model.current = createDiorama(canvas, { onReport: (report) => latest.current.onReport(report) })
    model.current.show(latest.current.id, latest.current.proposed)
    return model.current
  }, [])

  useEffect(() => {
    const { id: oldId, proposed: oldProposed } = latest.current
    latest.current = { id, proposed, onReport }
    if (oldId !== id || oldProposed !== proposed) model.current?.show(id, proposed)
  }, [id, proposed, onReport])

  return <GameCanvas create={create} id="diorama" className="hearing-canvas" label="A model of the street, with someone trying to walk along it" />
}
