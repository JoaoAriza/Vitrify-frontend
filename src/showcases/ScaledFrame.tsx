import { useEffect, useRef, useState } from 'react'
import styles from './ScaledFrame.module.css'

interface ScaledFrameProps {
  src: string
  title: string
  /** Largura e altura "reais" da tela simulada (ex.: 1440×900 ou 390×844). */
  width: number
  height: number
}

/**
 * Mostra a vitrine em tamanho real (1440 px ou 390 px) reduzida para caber no card.
 *
 * sandbox="allow-same-origin": scripts continuam proibidos (a vitrine não tem nenhum, e a CSP
 * dela também os bloqueia) — é defesa extra. allow-same-origin é necessário porque alguns
 * navegadores embutidos recusam carregar iframe de origem opaca (sandbox=""); o perigo seria
 * combinar com allow-scripts, o que nunca acontece aqui.
 * O iframe não recebe clique; o card inteiro abre em nova aba.
 */
export function ScaledFrame({ src, title, width, height }: ScaledFrameProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [boxWidth, setBoxWidth] = useState(320)

  useEffect(() => {
    const box = boxRef.current
    if (!box || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setBoxWidth(entry.contentRect.width))
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  const scale = boxWidth / width

  return (
    <div ref={boxRef} className={styles.box} style={{ height: Math.round(height * scale) }}>
      <iframe
        className={styles.frame}
        src={src}
        title={title}
        sandbox="allow-same-origin"
        loading="lazy"
        // Prévia reduzida não rola (o card abre a vitrine inteira); a barra só atrapalharia.
        scrolling="no"
        tabIndex={-1}
        style={{ width, height, transform: `scale(${scale})` }}
      />
    </div>
  )
}
