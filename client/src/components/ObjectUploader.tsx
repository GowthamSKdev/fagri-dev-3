import { useState } from "react";
import type { ReactNode } from "react";
import Uppy from "@uppy/core";
import { DashboardModal } from "@uppy/react";
import "@uppy/core/dist/style.min.css";
import "@uppy/dashboard/dist/style.min.css";
import AwsS3 from "@uppy/aws-s3";
import type { UploadResult } from "@uppy/core";
import { Button } from "@/components/ui/button";

interface ObjectUploaderProps {
  maxNumberOfFiles?: number;
  maxFileSize?: number;
  onGetUploadParameters: (file: { name: string }) => Promise<{
    method: "PUT";
    url: string;
    storagePath?: string;
  }>;
  onComplete?: (
    result: UploadResult<Record<string, unknown>, Record<string, unknown>>
  ) => void;
  buttonClassName?: string;
  children: ReactNode;
}

/**
 * A file upload component for renewable energy project documents
 */
export function ObjectUploader({
  maxNumberOfFiles = 1,
  maxFileSize = 10485760, // 10MB default
  onGetUploadParameters,
  onComplete,
  buttonClassName,
  children,
}: ObjectUploaderProps) {
  const [showModal, setShowModal] = useState(false);
  const [uppy] = useState(() =>
    new Uppy({
      restrictions: {
        maxNumberOfFiles,
        maxFileSize,
      },
      autoProceed: false,
    })
      .use(AwsS3, {
        shouldUseMultipart: false,
        getUploadParameters: async (file) => {
          // Call the user-provided function with simplified file info
          const result = await onGetUploadParameters({ name: file.name || 'unnamed' });
          // Store storagePath in file meta for later use
          if (result.storagePath) {
            uppy.setFileMeta(file.id, { storagePath: result.storagePath });
          }
          return {
            method: result.method,
            url: result.url,
          };
        },
      })
      .on("complete", (result) => {
        onComplete?.(result);
        // Clear all files from Uppy after successful upload
        // This ensures no old files are shown when reopening
        setTimeout(() => {
          uppy.cancelAll();
          const files = uppy.getFiles();
          files.forEach(file => {
            uppy.removeFile(file.id);
          });
        }, 100);
        setShowModal(false);
      })
  );

  return (
    <div>
      <Button onClick={() => setShowModal(true)} className={buttonClassName}>
        {children}
      </Button>

      <DashboardModal
        uppy={uppy}
        open={showModal}
        onRequestClose={() => setShowModal(false)}
        proudlyDisplayPoweredByUppy={false}
      />
    </div>
  );
}