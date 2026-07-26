import { useRouter } from "next/router";

export default function PdfViewer() {
  const router = useRouter();
  const { url } = router.query;

  if (!url) return null;

  return (
    <div className="pdf-viewer-page">
      <button
        className="btn"
        onClick={() => router.back()}
      >
        Back
      </button>

      <iframe
        src={`https://docs.google.com/gview?url=${url}&embedded=true`}
        title="Document preview"
      />
    </div>
  );
}
