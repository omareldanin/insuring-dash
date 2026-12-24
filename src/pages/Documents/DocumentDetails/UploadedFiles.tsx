import { FileText, ImageOff } from "lucide-react";

const isImage = (url: string) => /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(url);

/** Thumbnails/links for uploaded files. Missing files are shown as "not uploaded" instead of a broken link. */
export default function UploadedFiles({
  files,
  title,
}: {
  files: { name: string; url?: string }[];
  title?: string;
}) {
  return (
    <div>
      {title && <p className="text-xs text-gray-400 mb-2">{title}</p>}
      <div className="flex flex-wrap gap-3">
        {files.map((file) =>
          !file.url ? (
            <div key={file.name} className="w-28">
              <div className="w-28 h-28 rounded-lg border border-dashed border-gray-200 bg-gray-50 flex flex-col items-center justify-center text-gray-300">
                <ImageOff size={20} />
                <span className="mt-1 text-[11px] text-gray-400">غير مرفوع</span>
              </div>
              <p className="mt-1 text-xs text-center text-gray-500 truncate">
                {file.name}
              </p>
            </div>
          ) : isImage(file.url) ? (
            <a
              key={file.name}
              href={file.url}
              target="_blank"
              rel="noreferrer"
              className="group block w-28"
              title={`فتح ${file.name}`}
            >
              <div className="w-28 h-28 rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
                <img
                  src={file.url}
                  alt={file.name}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
              </div>
              <p className="mt-1 text-xs text-center text-gray-500 truncate">
                {file.name}
              </p>
            </a>
          ) : (
            <a
              key={file.name}
              href={file.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 h-fit bg-blue-50 text-blue-700 rounded-lg text-sm hover:bg-blue-100 transition"
            >
              <FileText size={15} />
              {file.name}
            </a>
          ),
        )}
      </div>
    </div>
  );
}
