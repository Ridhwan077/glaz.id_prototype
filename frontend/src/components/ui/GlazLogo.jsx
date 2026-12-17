import logo from '../../assets/glaz-logo.png';

/**
 * GLAZ.ID — Premium Auto Detail brand lockup (official logo asset).
 *
 * The bundled asset is the monochrome white glyph on a transparent background.
 * For the light theme it is inverted (see `.glaz-logo` in index.css) so it
 * reads as dark ink — the logo is therefore never the same colour in both themes.
 *
 * `size` = rendered logo height in px (width scales with the lockup ratio).
 */
export default function GlazLogo({ size = 40, className = '' }) {
  return (
    <img
      src={logo}
      alt="GLAZ.ID — Premium Auto Detail"
      height={size}
      style={{ height: size }}
      draggable={false}
      className={`glaz-logo w-auto select-none ${className}`}
    />
  );
}
