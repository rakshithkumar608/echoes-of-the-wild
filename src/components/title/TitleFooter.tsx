export default function TitleFooter() {
  return (
    <footer className="title-footer">
      <div className="title-motto-wrap">
        <div className="title-motto-ornament" aria-hidden="true">
          <span className="title-motto-line" />
          <span className="title-motto-crest" />
          <span className="title-motto-line" />
        </div>
        <div className="title-motto" aria-label="Explore, Discover, Uncover">
          <span className="title-motto-text">
            Explore <span className="title-motto-dot" aria-hidden="true">◆</span> Discover{" "}
            <span className="title-motto-dot" aria-hidden="true">◆</span> Uncover
          </span>
        </div>
      </div>
      <span className="title-version">— v0.1.0 —</span>
    </footer>
  );
}
