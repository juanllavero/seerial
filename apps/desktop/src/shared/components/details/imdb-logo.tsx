// The viewBox of the SVG is cropped to the drawing, and the size has the same proportion. Both sides
// are set: WebKit can give no width to an SVG that only has its height
function ImdbLogo() {
  return (
    <img
      src="/img/logos/imdb.svg"
      alt="IMDb Logo"
      draggable={false}
      className="h-[2.4dvh] w-[5dvh] shrink-0"
    />
  );
}

export default ImdbLogo;
