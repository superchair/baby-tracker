# Photos are scrapbook copies, not originals

Milestone photos are shrunk to at most 2048px and re-encoded as JPEG on the caregiver's device, and only that copy is uploaded. The app is a scrapbook, not a photo archive: the originals belong in the caregiver's own photo library. In return, uploads are fast on a phone connection, and re-encoding drops the metadata, including where a photo was taken, before it leaves the device.

## Consequences

- Full-resolution originals can never be recovered from the app.
- Deleting a photo or clearing its milestone deletes the files immediately. The bucket is deliberately unversioned, and the table's point-in-time recovery does not bring photos back.
