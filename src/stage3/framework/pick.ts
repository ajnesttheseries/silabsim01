/** Lets a lab's own 3D props select themselves like the kit's parts do (the open page installs the handler). */
export const s3Pick: { fn: (part: string | null) => void } = { fn: () => {} }

/** onClick helper for <mesh>/<group> in a lab's Extras */
export const pickOn = (part: string) => (e: { stopPropagation: () => void }) => {
  e.stopPropagation()
  s3Pick.fn(part)
}
