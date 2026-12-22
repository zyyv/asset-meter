import type { AssetMetadata } from '../types'
import { fieldDefinition } from './fields'
import { metadataPresentation } from './index'

export function galleryMetadata(data: AssetMetadata) {
  const tags = metadataPresentation(data).fields.map((field) => {
    const definition = fieldDefinition(field.key)
    return { ...field, icon: definition?.icon, section: definition?.section }
  })
  return {
    tags,
    status: data.status,
    error: data.message?.slice(0, 300),
    hasExif: data.groups.some(group => group.name === 'exif' || group.name === 'ifd0'),
    truncated: data.truncated,
  }
}
