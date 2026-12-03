import { ShaderBackdrop } from './ShaderBackdrop'

/** Theme background (grid / aurora / scanlines via CSS, optional shader) plus the grain overlay. */
export function Backdrop() {
  return (
    <>
      <div className="acc-backdrop" aria-hidden />
      <ShaderBackdrop />
      <div className="acc-grain" aria-hidden />
    </>
  )
}
