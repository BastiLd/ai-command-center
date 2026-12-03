/** Theme background (grid / aurora / scanlines via CSS) plus the grain overlay. */
export function Backdrop() {
  return (
    <>
      <div className="acc-backdrop" aria-hidden />
      <div className="acc-grain" aria-hidden />
    </>
  )
}
