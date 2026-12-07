/** Logo do app (identity/assets/logo.svg) sobre o bloco na cor primária. Decorativo. */
export function BrandMark({ size = 88 }: { size?: number }) {
  return (
    <div className="brand-mark" style={{ width: size, height: size }} aria-hidden="true">
      <img src="/brand/logo.svg" alt="" width={size * 0.62} height={size * 0.62} />
    </div>
  );
}
