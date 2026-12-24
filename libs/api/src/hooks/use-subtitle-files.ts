import type { SubtitleFile } from '@seerial/domain'
import { apiClient, unwrapApiPayload } from '../client'
import { API } from '../endpoints'

/** The video whose SRT files are edited: one of the library (`videoId`) or an extra (`filePath` and its owner) */
export interface SubtitleTarget {
    videoId?: string
    filePath?: string
    collectionId?: string
    albumId?: string
    playlistId?: string
}

/** The SRT files next to a video. Needs an administrator. */
export async function fetchSubtitleFiles(target: SubtitleTarget): Promise<SubtitleFile[]> {
    const response = await apiClient.get(API.videoStreaming.subtitleFiles, { params: target })
    return unwrapApiPayload<SubtitleFile[]>(response.data)
}

export async function fetchSubtitleFileContent(target: SubtitleTarget, suffix: string): Promise<string> {
    const response = await apiClient.get(API.videoStreaming.subtitleFileContent, { params: { ...target, suffix } })
    return unwrapApiPayload<string>(response.data)
}

export async function saveSubtitleFile(target: SubtitleTarget, suffix: string, content: string): Promise<SubtitleFile> {
    const response = await apiClient.put(API.videoStreaming.subtitleFiles, { ...target, suffix, content })
    return unwrapApiPayload<SubtitleFile>(response.data)
}

export async function deleteSubtitleFile(target: SubtitleTarget, suffix: string): Promise<void> {
    await apiClient.delete(API.videoStreaming.subtitleFiles, { params: { ...target, suffix } })
}
