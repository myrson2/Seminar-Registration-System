export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <p className="site-footer__text">
        &copy; {new Date().getFullYear()} Seminar Registration System. All rights reserved.
      </p>
    </footer>
  );
}
