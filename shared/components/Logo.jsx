// Pravi logo Vektora (logo.svg se nalazi u public/ svake aplikacije).
export default function Logo({ size = 40, className, style }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}logo.svg`}
      alt=""
      width={size}
      height={size}
      className={className}
      style={{ display: 'block', ...style }}
    />
  );
}
