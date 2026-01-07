import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Response } from "express";
import { randomUUID } from "crypto";
import {
  ObjectAclPolicy,
  ObjectPermission,
  canAccessObject,
  getObjectAclPolicy,
  setObjectAclPolicy,
} from "./objectAcl";
import { Readable } from "stream";

// ========================================
// FLOW SWISS S3-COMPATIBLE CONFIGURATION
// ========================================
// This file uses AWS S3 SDK v3 (@aws-sdk/client-s3) for Flow Swiss object storage
// Flow Swiss provides S3-compatible object storage with standard S3 API
//
// CREDENTIALS CONFIGURATION:
// To update Flow Swiss credentials in the future, modify the values below:
// - accessKeyId: Your Flow Swiss access key
// - secretAccessKey: Your Flow Swiss secret key
// - endpoint: Flow Swiss S3 endpoint URL
//
// Current credentials are hardcoded for production use.
// For environment-based configuration, replace hardcoded values with:
//   accessKeyId: process.env.FLOW_SWISS_ACCESS_KEY || ""
//   secretAccessKey: process.env.FLOW_SWISS_SECRET_KEY || ""
//   endpoint: process.env.FLOW_SWISS_ENDPOINT || "https://os.alp2.flow.swiss"
// ========================================

// Initialize S3 client with Flow Swiss credentials
export const objectStorageClient = new S3Client({
  // Flow Swiss S3 endpoint - compatible with AWS S3 API
  // Change this if using a different Flow Swiss region or S3-compatible service
  endpoint: "https://os.alp2.flow.swiss",
  
  // AWS Region is required by SDK but not used for Flow Swiss - use 'auto' as placeholder
  region: "auto",
  
  // Flow Swiss credentials - UPDATE THESE VALUES to change access credentials
  credentials: {
    // Access Key ID - identifies the Flow Swiss account
    accessKeyId: "e85aa29d437a63b6QW61",
    
    // Secret Access Key - authenticates API requests (keep this secure!)
    secretAccessKey: "92QYvb47PgWyZypLUelAr0UuJSRlE6RZ9jCaBNSb",
  },
  
  // Force path-style URLs (bucket.name/key instead of bucket-name.endpoint/key)
  // Required for S3-compatible services like Flow Swiss
  forcePathStyle: true,
  
  // Use HTTPS for secure connections
  tls: true,
});

export class ObjectNotFoundError extends Error {
  constructor() {
    super("Object not found");
    this.name = "ObjectNotFoundError";
    Object.setPrototypeOf(this, ObjectNotFoundError.prototype);
  }
}

// The object storage service is used to interact with the object storage service.
export class ObjectStorageService {
  constructor() {}

  // Gets the public object search paths.
  getPublicObjectSearchPaths(): Array<string> {
    const pathsStr = process.env.PUBLIC_OBJECT_SEARCH_PATHS || "";
    const paths = Array.from(
      new Set(
        pathsStr
          .split(",")
          .map((path) => path.trim())
          .filter((path) => path.length > 0)
      )
    );
    if (paths.length === 0) {
      throw new Error(
        "PUBLIC_OBJECT_SEARCH_PATHS not set. Create a bucket in 'Object Storage' " +
          "tool and set PUBLIC_OBJECT_SEARCH_PATHS env var (comma-separated paths)."
      );
    }
    return paths;
  }

  // Gets the private object directory.
  getPrivateObjectDir(): string {
    const dir = process.env.PRIVATE_OBJECT_DIR || "";
    if (!dir) {
      throw new Error(
        "PRIVATE_OBJECT_DIR not set. Create a bucket in 'Object Storage' " +
          "tool and set PRIVATE_OBJECT_DIR env var."
      );
    }
    return dir;
  }

  // Sanitize filename to remove special characters and spaces
  private sanitizeFilename(filename: string): string {
    // Replace spaces with hyphens
    let sanitized = filename.replace(/\s+/g, '-');
    // Remove or replace special characters except dots, hyphens, and underscores
    sanitized = sanitized.replace(/[^a-zA-Z0-9._-]/g, '-');
    // Remove multiple consecutive hyphens
    sanitized = sanitized.replace(/-+/g, '-');
    // Remove leading/trailing hyphens
    sanitized = sanitized.replace(/^-+|-+$/g, '');
    return sanitized;
  }

  // Gets the upload URL for an object entity.
  // Uses S3 presigned URLs instead of Google Cloud signed URLs
  async getObjectEntityUploadURL(filename?: string): Promise<{ uploadURL: string; storagePath: string }> {
    const bucketName = "uploads";  // Always use the uploads bucket
    
    const objectId = randomUUID();
    // Sanitize filename to remove spaces and special characters
    const sanitizedFilename = filename ? this.sanitizeFilename(filename) : '';
    // Include filename with extension if provided, otherwise just use objectId
    const pathSuffix = sanitizedFilename ? `${objectId}/${sanitizedFilename}` : objectId;
    const objectName = `.private/uploads/${pathSuffix}`;  // S3 key path

    // Generate presigned URL for PUT operation (S3-compatible)
    const uploadURL = await signObjectURL({
      bucketName,
      objectName,
      method: "PUT",
      ttlSec: 900,
    });
    
    // Return both the presigned URL for upload and the storage path for database
    // The storagePath should match what will be retrieved via getObjectEntityFile
    return {
      uploadURL,
      storagePath: `/objects/uploads/${pathSuffix}`
    };
  }

  // Upload Excel file to object storage using S3 PutObject
  async uploadExcelFile(buffer: Buffer, filename: string): Promise<string> {
    const privateDir = this.getPrivateObjectDir();
    const objectId = randomUUID();
    const objectPath = `${privateDir}/excel-imports/${objectId}/${filename}`;
    
    // Parse the path to get bucket and object name
    const { bucketName, objectName } = parseObjectPath(objectPath);
    
    // Upload file using S3 PutObjectCommand
    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: objectName,
      Body: buffer,
      ContentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      Metadata: {
        originalName: filename,
        uploadedAt: new Date().toISOString()
      }
    });
    
    await objectStorageClient.send(command);
    
    // Return the full path for storage
    return objectPath;
  }

  // Upload generic file to object storage using S3 PutObject
  async uploadFile(buffer: Buffer, filename: string, contentType: string, subFolder: string): Promise<string> {
    const privateDir = this.getPrivateObjectDir();
    const objectId = randomUUID();
    const sanitizedFilename = this.sanitizeFilename(filename);
    const objectPath = `${privateDir}/${subFolder}/${objectId}/${sanitizedFilename}`;
    
    // Parse the path to get bucket and object name
    const { bucketName, objectName } = parseObjectPath(objectPath);
    
    // Upload file using S3 PutObjectCommand
    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: objectName,
      Body: buffer,
      ContentType: contentType,
      Metadata: {
        originalName: filename,
        uploadedAt: new Date().toISOString()
      }
    });
    
    await objectStorageClient.send(command);
    
    // Return the full path for storage
    return objectPath;
  }

  // Download file from object storage using S3 GetObject
  async downloadFile(storageKey: string): Promise<Buffer | null> {
    try {
      // Parse the path to get bucket and object name
      const { bucketName, objectName } = parseObjectPath(storageKey);
      
      // Download file using S3 GetObjectCommand
      const command = new GetObjectCommand({
        Bucket: bucketName,
        Key: objectName,
      });
      
      const response = await objectStorageClient.send(command);
      
      // Convert stream to buffer
      if (response.Body) {
        const chunks: Uint8Array[] = [];
        for await (const chunk of response.Body as any) {
          chunks.push(chunk);
        }
        return Buffer.concat(chunks);
      }
      
      return null;
    } catch (error) {
      console.error('Error downloading file from object storage:', error);
      return null;
    }
  }

  // Download Excel file from object storage with fallback support
  async downloadExcelFile(objectPath: string, res: Response): Promise<void> {
    try {
      console.log(`🔍 DOWNLOAD: Attempting to download from path: ${objectPath}`);
      
      let bucketName: string;
      let objectName: string;
      
      // Check if this is a fallback pattern first (starts with "carbon-farming/imports")
      if (objectPath.startsWith('carbon-farming/imports/')) {
        console.log(`⚠️ DOWNLOAD: Detected fallback pattern, using smart search...`);
        
        // This is a fallback pattern like "carbon-farming/imports/PROJECT/BATCH/file.xlsx"
        // We need to search for the file in the excel-imports directory
        const privateDir = this.getPrivateObjectDir();
        const fileName = objectPath.split('/').pop() || 'unknown.xlsx';
        
        console.log(`🔍 DOWNLOAD: Searching for file "${fileName}" in excel-imports directory...`);
        
        // Parse the private directory to get bucket
        const privateParsed = parseObjectPath(privateDir);
        bucketName = privateParsed.bucketName;
        
        // List all files in excel-imports directory using S3 ListObjectsV2
        const prefix = `${privateParsed.objectName}/excel-imports/`;
        const listCommand = new ListObjectsV2Command({
          Bucket: bucketName,
          Prefix: prefix,
        });
        
        const listResponse = await objectStorageClient.send(listCommand);
        const files = listResponse.Contents || [];
        
        console.log(`🔍 DOWNLOAD: Found ${files.length} files in excel-imports directory`);
        console.log(`🔍 DOWNLOAD: Available files:`, files.map(f => f.Key).slice(0, 5));
        console.log(`🔍 DOWNLOAD: Looking for file ending with: /${fileName}`);
        
        // Find the file with matching name
        let matchingFile = files.find(f => f.Key?.endsWith(`/${fileName}`));
        
        if (!matchingFile) {
          // Try to find file with similar name (case insensitive)
          const baseFileName = fileName.toLowerCase().replace(/\.(xlsx|xls)$/i, '');
          console.log(`🔍 DOWNLOAD: Trying fuzzy match for base name: ${baseFileName}`);
          matchingFile = files.find(f => {
            const fName = f.Key?.split('/').pop()?.toLowerCase() || '';
            return fName.replace(/\.(xlsx|xls)$/i, '').includes(baseFileName.substring(0, 10));
          });
        }
        
        if (!matchingFile || !matchingFile.Key) {
          console.log(`❌ DOWNLOAD: File "${fileName}" not found even with fuzzy matching`);
          console.log(`🔍 DOWNLOAD: Available filenames:`, files.map(f => f.Key?.split('/').pop()).slice(0, 10));
          throw new ObjectNotFoundError();
        }
        
        objectName = matchingFile.Key;
        console.log(`✅ DOWNLOAD: Found file via fallback search: ${objectName}`);
        
      } else {
        // Try parsing as a proper object storage path
        try {
          const parsed = parseObjectPath(objectPath);
          bucketName = parsed.bucketName;
          objectName = parsed.objectName;
          
          console.log(`✅ DOWNLOAD: Parsed as object storage path - bucket: ${bucketName}, object: ${objectName}`);
        } catch (parseError) {
          console.log(`❌ DOWNLOAD: Failed to parse object path: ${parseError}`);
          throw new ObjectNotFoundError();
        }
      }
      
      // Check if file exists using S3 HeadObject
      try {
        const headCommand = new HeadObjectCommand({
          Bucket: bucketName,
          Key: objectName,
        });
        
        const metadata = await objectStorageClient.send(headCommand);
        
        // Set appropriate headers
        res.set({
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${metadata.Metadata?.originalname || 'excel-import.xlsx'}"`,
          "Content-Length": metadata.ContentLength?.toString(),
        });
      } catch (error) {
        console.log(`❌ DOWNLOAD: File does not exist: ${objectName}`);
        throw new ObjectNotFoundError();
      }
      
      // Stream the file to the response using S3 GetObject
      const getCommand = new GetObjectCommand({
        Bucket: bucketName,
        Key: objectName,
      });
      
      const response = await objectStorageClient.send(getCommand);
      
      if (response.Body) {
        const stream = response.Body as Readable;
        
        stream.on("error", (err: Error) => {
          console.error("Stream error:", err);
          if (!res.headersSent) {
            res.status(500).json({ error: "Error streaming file" });
          }
        });
        
        stream.pipe(res);
      } else {
        throw new Error("No body in S3 response");
      }
    } catch (error) {
      console.error("Error downloading Excel file:", error);
      if (error instanceof ObjectNotFoundError) {
        res.status(404).json({ error: "Excel file not found" });
      } else if (!res.headersSent) {
        res.status(500).json({ error: "Error downloading file" });
      }
    }
  }

  // Gets the object entity file metadata from the object path
  async getObjectEntityFile(objectPath: string): Promise<{ bucketName: string; objectName: string; exists: boolean }> {
    if (!objectPath.startsWith("/objects/")) {
      throw new ObjectNotFoundError();
    }

    // Path format: /objects/uploads/{uuid}/{filename}
    const parts = objectPath.slice(1).split("/");
    if (parts.length < 2) {
      throw new ObjectNotFoundError();
    }

    // Extract the part after /objects/ (filenames are now sanitized, no URL encoding needed)
    const entityId = parts.slice(1).join("/"); // e.g., "uploads/{uuid}/{filename}"
    
    // Construct the S3 path directly
    const bucketName = "uploads";
    const objectName = `.private/${entityId}`;  // e.g., ".private/uploads/{uuid}/{filename}"
    
    // Check if file exists using S3 HeadObject
    try {
      const headCommand = new HeadObjectCommand({
        Bucket: bucketName,
        Key: objectName,
      });
      
      await objectStorageClient.send(headCommand);
      
      return { bucketName, objectName, exists: true };
    } catch (error) {
      console.error(`File not found in S3: bucket=${bucketName}, key=${objectName}`);
      throw new ObjectNotFoundError();
    }
  }

  // Generate presigned URL for downloading/viewing an object
  async getPresignedUrl(bucketName: string, objectName: string, ttlSec: number = 3600): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: bucketName,
      Key: objectName,
    });
    
    const presignedUrl = await getSignedUrl(objectStorageClient, command, {
      expiresIn: ttlSec,
    });
    
    return presignedUrl;
  }

  // Normalizes the object entity path from S3 URL to /objects/ format
  normalizeObjectEntityPath(rawPath: string): string {
    // Handle Flow Swiss S3 URLs (similar to Google Storage URLs)
    if (rawPath.startsWith("https://") && rawPath.includes(".flow.swiss")) {
      const url = new URL(rawPath);
      const rawObjectPath = url.pathname;
  
      let objectEntityDir = this.getPrivateObjectDir();
      if (!objectEntityDir.endsWith("/")) {
        objectEntityDir = `${objectEntityDir}/`;
      }
  
      if (!rawObjectPath.startsWith(objectEntityDir)) {
        return rawObjectPath;
      }
  
      // Extract the entity ID from the path
      const entityId = rawObjectPath.slice(objectEntityDir.length);
      return `/objects/${entityId}`;
    }
    
    // Also handle legacy Google Storage URLs for backward compatibility
    if (rawPath.startsWith("https://storage.googleapis.com/")) {
      const url = new URL(rawPath);
      const rawObjectPath = url.pathname;
  
      let objectEntityDir = this.getPrivateObjectDir();
      if (!objectEntityDir.endsWith("/")) {
        objectEntityDir = `${objectEntityDir}/`;
      }
  
      if (!rawObjectPath.startsWith(objectEntityDir)) {
        return rawObjectPath;
      }
  
      const entityId = rawObjectPath.slice(objectEntityDir.length);
      return `/objects/${entityId}`;
    }
    
    return rawPath;
  }

  // Downloads an object to the response using S3 GetObject
  async downloadObject(fileInfo: { bucketName: string; objectName: string; exists: boolean }, res: Response, cacheTtlSec: number = 3600) {
    try {
      // Get file metadata using S3 HeadObject
      const headCommand = new HeadObjectCommand({
        Bucket: fileInfo.bucketName,
        Key: fileInfo.objectName,
      });
      
      const metadata = await objectStorageClient.send(headCommand);
      
      // Set appropriate headers
      res.set({
        "Content-Type": metadata.ContentType || "application/octet-stream",
        "Content-Length": metadata.ContentLength?.toString(),
        "Cache-Control": `public, max-age=${cacheTtlSec}`,
      });

      // Stream the file to the response using S3 GetObject
      const getCommand = new GetObjectCommand({
        Bucket: fileInfo.bucketName,
        Key: fileInfo.objectName,
      });
      
      const response = await objectStorageClient.send(getCommand);

      if (response.Body) {
        const stream = response.Body as Readable;
        
        stream.on("error", (err: Error) => {
          console.error("Stream error:", err);
          if (!res.headersSent) {
            res.status(500).json({ error: "Error streaming file" });
          }
        });

        stream.pipe(res);
      } else {
        throw new Error("No body in S3 response");
      }
    } catch (error) {
      console.error("Error downloading file:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Error downloading file" });
      }
    }
  }
}

// Parse object path to extract bucket name and object key
// Format: /bucket-name/object/path/to/file
function parseObjectPath(path: string): {
  bucketName: string;
  objectName: string;
} {
  if (!path.startsWith("/")) {
    path = `/${path}`;
  }
  const pathParts = path.split("/");
  if (pathParts.length < 3) {
    throw new Error("Invalid path: must contain at least a bucket name");
  }

  const bucketName = pathParts[1];
  const objectName = pathParts.slice(2).join("/");

  return {
    bucketName,
    objectName,
  };
}

// Generate presigned URL for S3 operations (replaces Google Cloud signed URLs)
async function signObjectURL({
  bucketName,
  objectName,
  method,
  ttlSec,
}: {
  bucketName: string;
  objectName: string;
  method: "GET" | "PUT" | "DELETE" | "HEAD";
  ttlSec: number;
}): Promise<string> {
  // Map HTTP methods to S3 commands
  let command;
  
  switch (method) {
    case "GET":
      command = new GetObjectCommand({ Bucket: bucketName, Key: objectName });
      break;
    case "PUT":
      command = new PutObjectCommand({ Bucket: bucketName, Key: objectName });
      break;
    case "DELETE":
      command = new DeleteObjectCommand({ Bucket: bucketName, Key: objectName });
      break;
    case "HEAD":
      command = new HeadObjectCommand({ Bucket: bucketName, Key: objectName });
      break;
    default:
      throw new Error(`Unsupported method: ${method}`);
  }
  
  // Generate presigned URL with expiration
  const signedUrl = await getSignedUrl(objectStorageClient, command, {
    expiresIn: ttlSec,
  });
  
  return signedUrl;
}
