/* tslint:disable */
/* eslint-disable */
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import type { TsoaRoute } from '@tsoa/runtime';
import {  fetchMiddlewares, ExpressTemplateService } from '@tsoa/runtime';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { WatchListController } from './../api/v1/watch-lists/infrastructure/web/controllers/WatchListController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { ContinueWatchingController } from './../api/v1/watch-lists/infrastructure/web/controllers/ContinueWatchingController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { VideoStreamingController } from './../api/v1/videos/infrastructure/web/controllers/VideoStreamingController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { VideosController } from './../api/v1/videos/infrastructure/web/controllers/VideosController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { OfflineController } from './../api/v1/videos/infrastructure/web/controllers/OfflineController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { UsersController } from './../api/v1/users/infrastructure/web/controllers/UsersController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { SongsController } from './../api/v1/songs/infrastructure/web/controllers/SongsController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { SearchController } from './../api/v1/shared/infrastructure/web/controllers/SearchController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { MediaController } from './../api/v1/shared/infrastructure/web/controllers/MediaController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { HealthController } from './../api/v1/shared/infrastructure/web/controllers/HealthController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { FilesController } from './../api/v1/shared/infrastructure/web/controllers/FilesController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { DownloadController } from './../api/v1/shared/infrastructure/web/controllers/DownloadController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { ArtworkController } from './../api/v1/shared/infrastructure/web/controllers/ArtworkController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { APIKeyController } from './../api/v1/shared/infrastructure/web/controllers/APIKeyController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { AlbumsController } from './../api/v1/albums/infrastructure/web/controllers/AlbumsController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { ArtistsController } from './../api/v1/artists/infrastructure/web/controllers/ArtistsController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { CollectionsController } from './../api/v1/collections/infrastructure/web/controllers/CollectionsController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { EpisodesController } from './../api/v1/episodes/infrastructure/web/controllers/EpisodesController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { ImagesController } from './../api/v1/images/infrastructure/web/controllers/ImagesController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { LibrariesController } from './../api/v1/libraries/infrastructure/web/controllers/LibrariesController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { MoviesController } from './../api/v1/movies/infrastructure/web/controllers/MoviesController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { PlayListController } from './../api/v1/playlists/infrastructure/web/controllers/PlayListController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { SeasonsController } from './../api/v1/seasons/infrastructure/web/controllers/SeasonsController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { SeriesController } from './../api/v1/series/infrastructure/web/controllers/SeriesController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { MusicController } from './../api/v1/music/infrastructure/web/controllers/MusicController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { MusicDownloadsController } from './../api/v1/catalog/infrastructure/web/controllers/MusicDownloadsController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { CatalogController } from './../api/v1/catalog/infrastructure/web/controllers/CatalogController';
// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
import { ServersController } from './../api/v1/servers/infrastructure/web/controllers/ServersController';
import { expressAuthentication } from './../middleware/tsoa.authentication';
// @ts-ignore - no great way to install types from subpackage
import type { Request as ExRequest, Response as ExResponse, RequestHandler, Router } from 'express';
const multer = require('multer');


const expressAuthenticationRecasted = expressAuthentication as (req: ExRequest, securityName: string, scopes?: string[], res?: ExResponse) => Promise<any>;


// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

const models: TsoaRoute.Models = {
    "ApiResponse_null_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":[null]},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateWatchStateDTO": {
        "dataType": "refObject",
        "properties": {
            "videoId": {"dataType":"string","required":true},
            "timeWatched": {"dataType":"double","required":true},
            "watched": {"dataType":"boolean","required":true},
            "userId": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "DetailsData": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string","required":true},
            "subtitle": {"dataType":"string"},
            "tagline": {"dataType":"string"},
            "year": {"dataType":"string"},
            "genres": {"dataType":"string","required":true},
            "score": {"dataType":"double"},
            "imdbScore": {"dataType":"double"},
            "description": {"dataType":"string","required":true},
            "directedBy": {"dataType":"string"},
            "createdBy": {"dataType":"string"},
            "watched": {"dataType":"boolean"},
            "coverSrc": {"dataType":"string"},
            "logoSrc": {"dataType":"string"},
            "backgroundSrc": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ContinueWatchingVideoDTO": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "subtitle": {"dataType":"string"},
            "episodeNumber": {"dataType":"double"},
            "seasonNumber": {"dataType":"double"},
            "date": {"dataType":"string","required":true},
            "duration": {"dataType":"double","required":true},
            "timeWatched": {"dataType":"double","required":true},
            "genres": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "overview": {"dataType":"string","required":true},
            "backgroundImage": {"dataType":"string","required":true},
            "posterImage": {"dataType":"string","required":true},
            "logoImage": {"dataType":"string","required":true},
            "titleWithLogo": {"dataType":"boolean"},
            "videoImage": {"dataType":"string","required":true},
            "movieId": {"dataType":"string"},
            "episodeId": {"dataType":"string"},
            "seriesId": {"dataType":"string"},
            "videoId": {"dataType":"string","required":true},
            "details": {"dataType":"union","subSchemas":[{"ref":"DetailsData"},{"dataType":"enum","enums":[null]}],"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_ContinueWatchingVideoDTO-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"ContinueWatchingVideoDTO"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "PlaybackSessionResponseDTO": {
        "dataType": "refObject",
        "properties": {
            "mode": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["direct"]},{"dataType":"enum","enums":["remux"]},{"dataType":"enum","enums":["transcode"]}],"required":true},
            "url": {"dataType":"string","required":true},
            "sessionId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "bitrate": {"dataType":"double","required":true},
            "sourceBitrate": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_PlaybackSessionResponseDTO_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"PlaybackSessionResponseDTO"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "PlaybackSessionDTO": {
        "dataType": "refObject",
        "properties": {
            "videoId": {"dataType":"string","required":true},
            "audioTrack": {"dataType":"double"},
            "videoCodecs": {"dataType":"array","array":{"dataType":"string"}},
            "audioCodecs": {"dataType":"array","array":{"dataType":"string"}},
            "excludedAudioCodecs": {"dataType":"array","array":{"dataType":"string"}},
            "hdr": {"dataType":"boolean"},
            "maxHeight": {"dataType":"double"},
            "maxBitrate": {"dataType":"double"},
            "minimumMode": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["direct"]},{"dataType":"enum","enums":["remux"]},{"dataType":"enum","enums":["transcode"]}]},
            "replaces": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_number_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SessionQualityDTO": {
        "dataType": "refObject",
        "properties": {
            "maxBitrate": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_boolean_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"boolean"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SessionSubtitleResponseDTO": {
        "dataType": "refObject",
        "properties": {
            "ready": {"dataType":"boolean","required":true},
            "url": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_SessionSubtitleResponseDTO_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"SessionSubtitleResponseDTO"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_string-or-null_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "VideoUrlDTO": {
        "dataType": "refObject",
        "properties": {
            "filePath": {"dataType":"string","required":true},
            "localId": {"dataType":"string"},
            "collectionId": {"dataType":"string"},
            "albumId": {"dataType":"string"},
            "playlistId": {"dataType":"string"},
            "start": {"dataType":"double"},
            "audio": {"dataType":"double"},
            "expiresIn": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"string"}]},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SubtitleFile": {
        "dataType": "refObject",
        "properties": {
            "suffix": {"dataType":"string","required":true},
            "fileName": {"dataType":"string","required":true},
            "size": {"dataType":"double","required":true},
            "modifiedAt": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_SubtitleFile-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"SubtitleFile"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_string_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_SubtitleFile_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"SubtitleFile"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SaveSubtitleFileDTO": {
        "dataType": "refObject",
        "properties": {
            "videoId": {"dataType":"string"},
            "filePath": {"dataType":"string"},
            "collectionId": {"dataType":"string"},
            "albumId": {"dataType":"string"},
            "playlistId": {"dataType":"string"},
            "suffix": {"dataType":"string","required":true},
            "content": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_number-or-null_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}]},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "VideoVolumeGainDTO": {
        "dataType": "refObject",
        "properties": {
            "filePath": {"dataType":"string","required":true},
            "collectionId": {"dataType":"string"},
            "albumId": {"dataType":"string"},
            "playlistId": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SubtitleUrlDTO": {
        "dataType": "refObject",
        "properties": {
            "videoId": {"dataType":"string"},
            "filePath": {"dataType":"string"},
            "collectionId": {"dataType":"string"},
            "albumId": {"dataType":"string"},
            "playlistId": {"dataType":"string"},
            "file": {"dataType":"string","required":true},
            "expiresIn": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"string"}]},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CastData": {
        "dataType": "refObject",
        "properties": {
            "name": {"dataType":"string","required":true},
            "character": {"dataType":"string","required":true},
            "profileImage": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "Video": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "fileSrc": {"dataType":"string","required":true},
            "hash": {"dataType":"string","required":true},
            "runtime": {"dataType":"double","required":true},
            "fileSize": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}]},
            "fileModifiedAt": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}]},
            "imgSrc": {"dataType":"string","required":true},
            "imgUrls": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "continueWatching": {"dataType":"array","array":{"dataType":"refObject","ref":"ContinueWatching"},"required":true},
            "watchLists": {"dataType":"array","array":{"dataType":"refObject","ref":"WatchList"},"required":true},
            "mediaInfo": {"ref":"MediaInfo"},
            "videoTracks": {"dataType":"array","array":{"dataType":"refObject","ref":"VideoTrack"}},
            "subtitleTracks": {"dataType":"array","array":{"dataType":"refObject","ref":"SubtitleTrack"}},
            "audioTracks": {"dataType":"array","array":{"dataType":"refObject","ref":"AudioTrack"}},
            "chapters": {"dataType":"array","array":{"dataType":"refObject","ref":"Chapter"}},
            "selectedAudioTrack": {"dataType":"double"},
            "selectedSubtitleTrack": {"dataType":"double"},
            "extraType": {"dataType":"string"},
            "episodeId": {"dataType":"string"},
            "movieId": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "Episode": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "seasonId": {"dataType":"string","required":true},
            "name": {"dataType":"string","required":true},
            "nameLock": {"dataType":"boolean","required":true},
            "year": {"dataType":"string","required":true},
            "yearLock": {"dataType":"boolean","required":true},
            "overview": {"dataType":"string","required":true},
            "overviewLock": {"dataType":"boolean","required":true},
            "score": {"dataType":"double","required":true},
            "directedBy": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "directedByLock": {"dataType":"boolean","required":true},
            "writtenBy": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "writtenByLock": {"dataType":"boolean","required":true},
            "episodeNumber": {"dataType":"double","required":true},
            "seasonNumber": {"dataType":"double","required":true},
            "order": {"dataType":"double","required":true},
            "metadataSeason": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}]},
            "metadataEpisode": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}]},
            "video": {"ref":"Video","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "WatchList": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "userId": {"dataType":"string","required":true},
            "seriesId": {"dataType":"string"},
            "seasonId": {"dataType":"string"},
            "episodeId": {"dataType":"string"},
            "episode": {"ref":"Episode"},
            "movieId": {"dataType":"string"},
            "movie": {"ref":"Movie"},
            "videoId": {"dataType":"string"},
            "video": {"ref":"Video"},
            "timeWatched": {"dataType":"double","required":true},
            "watched": {"dataType":"boolean","required":true},
            "lastWatched": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "Movie": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "libraryId": {"dataType":"string","required":true},
            "collectionId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "imdbId": {"dataType":"string","required":true},
            "themdbId": {"dataType":"double","required":true},
            "imdbScore": {"dataType":"double","required":true},
            "score": {"dataType":"double","required":true},
            "order": {"dataType":"double","required":true},
            "name": {"dataType":"string","required":true},
            "nameLock": {"dataType":"boolean","required":true},
            "overview": {"dataType":"string","required":true},
            "overviewLock": {"dataType":"boolean","required":true},
            "year": {"dataType":"string","required":true},
            "yearLock": {"dataType":"boolean","required":true},
            "tagline": {"dataType":"string","required":true},
            "taglineLock": {"dataType":"boolean","required":true},
            "genres": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "genresLock": {"dataType":"boolean","required":true},
            "productionStudios": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "productionStudiosLock": {"dataType":"boolean","required":true},
            "directedBy": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "directedByLock": {"dataType":"boolean","required":true},
            "writtenBy": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "writtenByLock": {"dataType":"boolean","required":true},
            "creator": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "creatorLock": {"dataType":"boolean","required":true},
            "musicComposer": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "musicComposerLock": {"dataType":"boolean","required":true},
            "cast": {"dataType":"array","array":{"dataType":"refObject","ref":"CastData"},"required":true},
            "videoSrc": {"dataType":"string","required":true},
            "musicSrc": {"dataType":"string","required":true},
            "folder": {"dataType":"string","required":true},
            "logoSrc": {"dataType":"string","required":true},
            "logoHidden": {"dataType":"boolean"},
            "showTitleWithLogo": {"dataType":"union","subSchemas":[{"dataType":"boolean"},{"dataType":"enum","enums":[null]}]},
            "titleWithLogo": {"dataType":"boolean"},
            "logosUrls": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "backgroundSrc": {"dataType":"string","required":true},
            "backgroundsUrls": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "coverSrc": {"dataType":"string","required":true},
            "coversUrls": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "watchLists": {"dataType":"array","array":{"dataType":"refObject","ref":"WatchList"},"required":true},
            "videos": {"dataType":"array","array":{"dataType":"refObject","ref":"Video"},"required":true},
            "extras": {"dataType":"array","array":{"dataType":"refObject","ref":"Video"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "Season": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "seriesId": {"dataType":"string","required":true},
            "order": {"dataType":"double","required":true},
            "name": {"dataType":"string","required":true},
            "nameLock": {"dataType":"boolean","required":true},
            "year": {"dataType":"string","required":true},
            "yearLock": {"dataType":"boolean","required":true},
            "overview": {"dataType":"string","required":true},
            "overviewLock": {"dataType":"boolean","required":true},
            "seasonNumber": {"dataType":"double","required":true},
            "backgroundSrc": {"dataType":"string","required":true},
            "backgroundsUrls": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "videoSrc": {"dataType":"string","required":true},
            "musicSrc": {"dataType":"string","required":true},
            "watchLists": {"dataType":"array","array":{"dataType":"refObject","ref":"WatchList"},"required":true},
            "episodes": {"dataType":"array","array":{"dataType":"refObject","ref":"Episode"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "Series": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "libraryId": {"dataType":"string","required":true},
            "collectionId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "themdbId": {"dataType":"double","required":true},
            "order": {"dataType":"double","required":true},
            "name": {"dataType":"string","required":true},
            "nameLock": {"dataType":"boolean","required":true},
            "overview": {"dataType":"string","required":true},
            "overviewLock": {"dataType":"boolean","required":true},
            "year": {"dataType":"string","required":true},
            "yearLock": {"dataType":"boolean","required":true},
            "score": {"dataType":"double","required":true},
            "tagline": {"dataType":"string","required":true},
            "taglineLock": {"dataType":"boolean","required":true},
            "logoSrc": {"dataType":"string","required":true},
            "logoHidden": {"dataType":"boolean"},
            "logosUrls": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "coverSrc": {"dataType":"string","required":true},
            "coversUrls": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "productionStudios": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "productionStudiosLock": {"dataType":"boolean","required":true},
            "creator": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "creatorLock": {"dataType":"boolean","required":true},
            "musicComposer": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "musicComposerLock": {"dataType":"boolean","required":true},
            "genres": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "genresLock": {"dataType":"boolean","required":true},
            "cast": {"dataType":"array","array":{"dataType":"refObject","ref":"CastData"},"required":true},
            "preferAudioLan": {"dataType":"string"},
            "preferSubLan": {"dataType":"string"},
            "subsMode": {"dataType":"string"},
            "folder": {"dataType":"string","required":true},
            "episodeGroupId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "analyzingFiles": {"dataType":"boolean","required":true},
            "watchLists": {"dataType":"array","array":{"dataType":"refObject","ref":"WatchList"},"required":true},
            "seasons": {"dataType":"array","array":{"dataType":"refObject","ref":"Season"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ContinueWatching": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "userId": {"dataType":"string","required":true},
            "seriesId": {"dataType":"string"},
            "series": {"ref":"Series"},
            "movieId": {"dataType":"string"},
            "movie": {"ref":"Movie"},
            "videoId": {"dataType":"string","required":true},
            "video": {"ref":"Video","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MediaInfo": {
        "dataType": "refObject",
        "properties": {
            "file": {"dataType":"string","required":true},
            "location": {"dataType":"string","required":true},
            "bitrate": {"dataType":"string","required":true},
            "duration": {"dataType":"string","required":true},
            "size": {"dataType":"string","required":true},
            "container": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "VideoTrack": {
        "dataType": "refObject",
        "properties": {
            "displayTitle": {"dataType":"string","required":true},
            "id": {"dataType":"double","required":true},
            "selected": {"dataType":"boolean","required":true},
            "codec": {"dataType":"string","required":true},
            "codecExt": {"dataType":"string","required":true},
            "bitrate": {"dataType":"string","required":true},
            "framerate": {"dataType":"string","required":true},
            "codedHeight": {"dataType":"string","required":true},
            "codedWidth": {"dataType":"string","required":true},
            "chromaLocation": {"dataType":"string","required":true},
            "colorSpace": {"dataType":"string","required":true},
            "aspectRatio": {"dataType":"string","required":true},
            "profile": {"dataType":"string","required":true},
            "refFrames": {"dataType":"string","required":true},
            "colorRange": {"dataType":"string","required":true},
            "colorTransfer": {"dataType":"string"},
            "hdrFormat": {"dataType":"string"},
            "hasDolbyVision": {"dataType":"boolean"},
            "hasHdr10Plus": {"dataType":"boolean"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SubtitleTrack": {
        "dataType": "refObject",
        "properties": {
            "displayTitle": {"dataType":"string","required":true},
            "id": {"dataType":"double","required":true},
            "language": {"dataType":"string","required":true},
            "languageTag": {"dataType":"string","required":true},
            "selected": {"dataType":"boolean","required":true},
            "codec": {"dataType":"string","required":true},
            "codecExt": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "forced": {"dataType":"boolean"},
            "externalFile": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "AudioTrack": {
        "dataType": "refObject",
        "properties": {
            "displayTitle": {"dataType":"string","required":true},
            "id": {"dataType":"double","required":true},
            "language": {"dataType":"string","required":true},
            "languageTag": {"dataType":"string","required":true},
            "selected": {"dataType":"boolean","required":true},
            "codec": {"dataType":"string","required":true},
            "codecExt": {"dataType":"string","required":true},
            "channels": {"dataType":"string","required":true},
            "channelLayout": {"dataType":"string","required":true},
            "bitrate": {"dataType":"string","required":true},
            "bitDepth": {"dataType":"string","required":true},
            "profile": {"dataType":"string","required":true},
            "samplingRate": {"dataType":"string","required":true},
            "hasDolbyAtmos": {"dataType":"boolean"},
            "hasDtsX": {"dataType":"boolean"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "Chapter": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string","required":true},
            "time": {"dataType":"double","required":true},
            "displayTime": {"dataType":"string","required":true},
            "thumbnailSrc": {"dataType":"string","required":true},
            "thumbnailPending": {"dataType":"boolean"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_Video_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"Video"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MediaInfoData": {
        "dataType": "refObject",
        "properties": {
            "mediaInfo": {"dataType":"union","subSchemas":[{"ref":"MediaInfo"},{"dataType":"undefined"}],"required":true},
            "videoTracks": {"dataType":"array","array":{"dataType":"refObject","ref":"VideoTrack"},"required":true},
            "subtitleTracks": {"dataType":"array","array":{"dataType":"refObject","ref":"SubtitleTrack"},"required":true},
            "audioTracks": {"dataType":"array","array":{"dataType":"refObject","ref":"AudioTrack"},"required":true},
            "chapters": {"dataType":"array","array":{"dataType":"refObject","ref":"Chapter"},"required":true},
            "duration": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "PlayBackConfig": {
        "dataType": "refObject",
        "properties": {
            "preferAudioLan": {"dataType":"string","required":true},
            "preferSubLan": {"dataType":"string","required":true},
            "subsMode": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "PlayBackInfo": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string","required":true},
            "subtitle": {"dataType":"string"},
            "info": {"dataType":"string"},
            "mediaInfoData": {"ref":"MediaInfoData"},
            "playBackConfig": {"ref":"PlayBackConfig"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_PlayBackInfo_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"PlayBackInfo"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SetVideoTrackSelectionDTO": {
        "dataType": "refObject",
        "properties": {
            "selectedAudioTrack": {"dataType":"double"},
            "selectedSubtitleTrack": {"dataType":"double"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateVideoDTO": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string"},
            "fileSrc": {"dataType":"string"},
            "runtime": {"dataType":"double"},
            "imgSrc": {"dataType":"string"},
            "imgUrls": {"dataType":"array","array":{"dataType":"string"}},
            "selectedAudioTrack": {"dataType":"double"},
            "selectedSubtitleTrack": {"dataType":"double"},
            "extraType": {"dataType":"string"},
            "episodeId": {"dataType":"string"},
            "movieId": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SetVideoWatchStateDTO": {
        "dataType": "refObject",
        "properties": {
            "watched": {"dataType":"boolean","required":true},
            "userId": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MediaSegment": {
        "dataType": "refObject",
        "properties": {
            "start": {"dataType":"double","required":true},
            "end": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}],"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MediaSegments": {
        "dataType": "refObject",
        "properties": {
            "intro": {"dataType":"array","array":{"dataType":"refObject","ref":"MediaSegment"},"required":true},
            "recap": {"dataType":"array","array":{"dataType":"refObject","ref":"MediaSegment"},"required":true},
            "credits": {"dataType":"array","array":{"dataType":"refObject","ref":"MediaSegment"},"required":true},
            "preview": {"dataType":"array","array":{"dataType":"refObject","ref":"MediaSegment"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MediaSegments-or-null_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"union","subSchemas":[{"ref":"MediaSegments"},{"dataType":"enum","enums":[null]}]},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_Chapter-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"Chapter"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "OfflineOptionDTO": {
        "dataType": "refObject",
        "properties": {
            "quality": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["original"]},{"dataType":"enum","enums":["2160p"]},{"dataType":"enum","enums":["1080p"]},{"dataType":"enum","enums":["720p"]}],"required":true},
            "size": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_OfflineOptionDTO-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"OfflineOptionDTO"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "OfflineFileDTO": {
        "dataType": "refObject",
        "properties": {
            "jobId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "status": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["queued"]},{"dataType":"enum","enums":["processing"]},{"dataType":"enum","enums":["ready"]},{"dataType":"enum","enums":["error"]}],"required":true},
            "progress": {"dataType":"double","required":true},
            "url": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "size": {"dataType":"double","required":true},
            "extension": {"dataType":"string","required":true},
            "tracks": {"dataType":"nestedObjectLiteral","nestedProperties":{},"additionalProperties":{"dataType":"double"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_OfflineFileDTO_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"OfflineFileDTO"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "OfflineRequestDTO": {
        "dataType": "refObject",
        "properties": {
            "quality": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["original"]},{"dataType":"enum","enums":["2160p"]},{"dataType":"enum","enums":["1080p"]},{"dataType":"enum","enums":["720p"]}],"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UserDTO": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "username": {"dataType":"string","required":true},
            "avatar": {"dataType":"string"},
            "allowRemote": {"dataType":"boolean","required":true},
            "type": {"dataType":"string","required":true},
            "allowVideoTranscoding": {"dataType":"boolean","required":true},
            "internetBitrateLimit": {"dataType":"double"},
            "allowDownloads": {"dataType":"boolean","required":true},
            "hideInLogin": {"dataType":"boolean","required":true},
            "maxSessions": {"dataType":"double","required":true},
            "libraryIds": {"dataType":"array","array":{"dataType":"string"}},
            "playlistIds": {"dataType":"array","array":{"dataType":"string"}},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse__token-string--user-UserDTO__": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"nestedObjectLiteral","nestedProperties":{"user":{"ref":"UserDTO","required":true},"token":{"dataType":"string","required":true}}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UserType": {
        "dataType": "refEnum",
        "enums": ["normal","admin"],
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CreateUserDTO": {
        "dataType": "refObject",
        "properties": {
            "username": {"dataType":"string","required":true},
            "password": {"dataType":"string"},
            "avatar": {"dataType":"string"},
            "allowRemote": {"dataType":"boolean"},
            "type": {"ref":"UserType"},
            "allowVideoTranscoding": {"dataType":"boolean"},
            "internetBitrateLimit": {"dataType":"double"},
            "allowDownloads": {"dataType":"boolean"},
            "hideInLogin": {"dataType":"boolean"},
            "maxSessions": {"dataType":"double"},
            "libraryIds": {"dataType":"array","array":{"dataType":"string"}},
            "playlistIds": {"dataType":"array","array":{"dataType":"string"}},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_UserDTO_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"UserDTO"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateUserDTO": {
        "dataType": "refObject",
        "properties": {
            "username": {"dataType":"string"},
            "password": {"dataType":"string"},
            "avatar": {"dataType":"string"},
            "allowRemote": {"dataType":"boolean"},
            "type": {"ref":"UserType"},
            "allowVideoTranscoding": {"dataType":"boolean"},
            "internetBitrateLimit": {"dataType":"double"},
            "allowDownloads": {"dataType":"boolean"},
            "hideInLogin": {"dataType":"boolean"},
            "maxSessions": {"dataType":"double"},
            "libraryIds": {"dataType":"array","array":{"dataType":"string"}},
            "playlistIds": {"dataType":"array","array":{"dataType":"string"}},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_UserDTO-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"UserDTO"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LoginResponseDTO": {
        "dataType": "refObject",
        "properties": {
            "user": {"dataType":"union","subSchemas":[{"ref":"UserDTO"},{"dataType":"enum","enums":[null]}],"required":true},
            "token": {"dataType":"string"},
            "error": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_LoginResponseDTO_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"LoginResponseDTO"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LoginDTO": {
        "dataType": "refObject",
        "properties": {
            "username": {"dataType":"string","required":true},
            "password": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SongFileTags": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string","required":true},
            "artists": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "composers": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "trackNumber": {"dataType":"double","required":true},
            "discNumber": {"dataType":"double","required":true},
            "baseline": {"dataType":"boolean"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "AudioQuality": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["lossy"]},{"dataType":"enum","enums":["lossless"]},{"dataType":"enum","enums":["hi-res"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "Song": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string"},
            "albumId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "title": {"dataType":"string","required":true},
            "originalTitle": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "fileSize": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}]},
            "fileTags": {"dataType":"union","subSchemas":[{"ref":"SongFileTags"},{"dataType":"enum","enums":[null]}]},
            "codec": {"dataType":"string","required":true},
            "hasDolbyAtmos": {"dataType":"boolean","required":true},
            "audioQuality": {"dataType":"union","subSchemas":[{"ref":"AudioQuality"},{"dataType":"enum","enums":[null]}]},
            "trackNumber": {"dataType":"double","required":true},
            "discNumber": {"dataType":"double","required":true},
            "artists": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "composers": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "duration": {"dataType":"double","required":true},
            "fileSrc": {"dataType":"string","required":true},
            "coverSrc": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "year": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "atmosFileSrc": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "atmosMatchGainDb": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}]},
            "loudnessLufs": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}]},
            "volumeGainDb": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}]},
            "fileModifiedAt": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}]},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_Song_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"Song"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateSongDTO": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string"},
            "codec": {"dataType":"string"},
            "hasDolbyAtmos": {"dataType":"boolean"},
            "atmosFileSrc": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "atmosMatchGainDb": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}]},
            "loudnessLufs": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}]},
            "volumeGainDb": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"enum","enums":[null]}]},
            "trackNumber": {"dataType":"double"},
            "discNumber": {"dataType":"double"},
            "artists": {"dataType":"array","array":{"dataType":"string"}},
            "composers": {"dataType":"array","array":{"dataType":"string"}},
            "duration": {"dataType":"double"},
            "fileSrc": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ReorderLiveVersionsDTO": {
        "dataType": "refObject",
        "properties": {
            "versions": {"dataType":"array","array":{"dataType":"nestedObjectLiteral","nestedProperties":{"start":{"dataType":"double"},"src":{"dataType":"string","required":true}}},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "PlainLyricsLine": {
        "dataType": "refObject",
        "properties": {
            "original": {"dataType":"string"},
            "pronunciation": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LyricWord": {
        "dataType": "refObject",
        "properties": {
            "text": {"dataType":"string","required":true},
            "startTime": {"dataType":"double","required":true},
            "endTime": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "EnhancedLyricsLine": {
        "dataType": "refObject",
        "properties": {
            "original": {"dataType":"array","array":{"dataType":"refObject","ref":"LyricWord"},"required":true},
            "pronunciation": {"dataType":"array","array":{"dataType":"refObject","ref":"LyricWord"}},
            "backgroundVocals": {"dataType":"array","array":{"dataType":"refObject","ref":"LyricWord"}},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LyricsLine": {
        "dataType": "refObject",
        "properties": {
            "agent": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["v1"]},{"dataType":"enum","enums":["v2"]}],"required":true},
            "startTime": {"dataType":"double","required":true},
            "plainText": {"ref":"PlainLyricsLine"},
            "words": {"ref":"EnhancedLyricsLine"},
            "translation": {"dataType":"string"},
            "isBlank": {"dataType":"boolean"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_LyricsLine-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"LyricsLine"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LyricFileFormat": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["ttml"]},{"dataType":"enum","enums":["lrc"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LyricFileRole": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["original"]},{"dataType":"enum","enums":["translation"]},{"dataType":"enum","enums":["pronunciation"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LyricFile": {
        "dataType": "refObject",
        "properties": {
            "format": {"ref":"LyricFileFormat","required":true},
            "role": {"ref":"LyricFileRole","required":true},
            "language": {"dataType":"string"},
            "fileName": {"dataType":"string","required":true},
            "size": {"dataType":"double","required":true},
            "modifiedAt": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_LyricFile-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"LyricFile"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_LyricFile_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"LyricFile"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SaveLyricFileBodyDTO": {
        "dataType": "refObject",
        "properties": {
            "format": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["ttml"]},{"dataType":"enum","enums":["lrc"]}],"required":true},
            "role": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["original"]},{"dataType":"enum","enums":["translation"]},{"dataType":"enum","enums":["pronunciation"]}],"required":true},
            "language": {"dataType":"string"},
            "content": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SongUrlDTO": {
        "dataType": "refObject",
        "properties": {
            "filePath": {"dataType":"string","required":true},
            "localId": {"dataType":"string"},
            "expiresIn": {"dataType":"union","subSchemas":[{"dataType":"double"},{"dataType":"string"}]},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MediaSearchResult": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "url": {"dataType":"string","required":true},
            "duration": {"dataType":"double","required":true},
            "thumbnail": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MediaSearchResult-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"MediaSearchResult"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LibrarySearchItemType": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["collection"]},{"dataType":"enum","enums":["movie"]},{"dataType":"enum","enums":["series"]},{"dataType":"enum","enums":["album"]},{"dataType":"enum","enums":["artist"]},{"dataType":"enum","enums":["episode"]},{"dataType":"enum","enums":["song"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LibrarySearchDetailsType": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["collection"]},{"dataType":"enum","enums":["movie"]},{"dataType":"enum","enums":["series"]},{"dataType":"enum","enums":["album"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LibrarySearchNavigationTarget": {
        "dataType": "refObject",
        "properties": {
            "detailsType": {"ref":"LibrarySearchDetailsType","required":true},
            "detailsId": {"dataType":"string","required":true},
            "focusItemId": {"dataType":"string"},
            "currentSeasonNumber": {"dataType":"double"},
            "details": {"ref":"DetailsData"},
            "collectionId": {"dataType":"string"},
            "numberOfItems": {"dataType":"double"},
            "collageImages": {"dataType":"array","array":{"dataType":"string"}},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LibrarySearchItem": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "type": {"ref":"LibrarySearchItemType","required":true},
            "title": {"dataType":"string","required":true},
            "subtitle": {"dataType":"string"},
            "imageSrc": {"dataType":"string"},
            "libraryType": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["Shows"]},{"dataType":"enum","enums":["Movies"]},{"dataType":"enum","enums":["Music"]}]},
            "navigation": {"ref":"LibrarySearchNavigationTarget","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_LibrarySearchItem-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"LibrarySearchItem"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_unknown_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"any"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "HealthStatus": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["ok"]},{"dataType":"enum","enums":["degraded"]},{"dataType":"enum","enums":["down"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "HealthResponse": {
        "dataType": "refObject",
        "properties": {
            "status": {"ref":"HealthStatus","required":true},
            "checks": {"dataType":"nestedObjectLiteral","nestedProperties":{"tmdb":{"ref":"HealthStatus","required":true},"ffmpeg":{"ref":"HealthStatus","required":true},"database":{"ref":"HealthStatus","required":true},"filesystem":{"ref":"HealthStatus","required":true}},"required":true},
            "uptime": {"dataType":"double","required":true},
            "timestamp": {"dataType":"double","required":true},
            "version": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_HealthResponse_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"HealthResponse"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_string-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"string"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "FileItem": {
        "dataType": "refObject",
        "properties": {
            "name": {"dataType":"string","required":true},
            "isFolder": {"dataType":"boolean","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_FileItem-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"FileItem"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "DownloadVideoDTO": {
        "dataType": "refObject",
        "properties": {
            "url": {"dataType":"string","required":true},
            "owner": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["movie"]},{"dataType":"enum","enums":["series"]},{"dataType":"enum","enums":["season"]}],"required":true},
            "id": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "DownloadMusicDTO": {
        "dataType": "refObject",
        "properties": {
            "url": {"dataType":"string","required":true},
            "owner": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["movie"]},{"dataType":"enum","enums":["series"]},{"dataType":"enum","enums":["season"]}],"required":true},
            "id": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "DownloadImageDTO": {
        "dataType": "refObject",
        "properties": {
            "url": {"dataType":"string","required":true},
            "downloadFolder": {"dataType":"string","required":true},
            "fileName": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse___91_field-string_93__58_string__": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"nestedObjectLiteral","nestedProperties":{},"additionalProperties":{"dataType":"string"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse__path-string__": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"nestedObjectLiteral","nestedProperties":{"path":{"dataType":"string","required":true}}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ArtworkAddressDTO": {
        "dataType": "refObject",
        "properties": {
            "url": {"dataType":"string","required":true},
            "kind": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "APIKeyResponse": {
        "dataType": "refObject",
        "properties": {
            "status": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["VALID_API_KEY"]},{"dataType":"enum","enums":["INVALID_API_KEY"]}],"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_APIKeyResponse_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"APIKeyResponse"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "APIKeyDTO": {
        "dataType": "refObject",
        "properties": {
            "apiKey": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "AlbumFileTags": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string","required":true},
            "year": {"dataType":"string","required":true},
            "genres": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "artists": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "baseline": {"dataType":"boolean"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "Album": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "libraryId": {"dataType":"string","required":true},
            "collectionId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "title": {"dataType":"string","required":true},
            "year": {"dataType":"string"},
            "genres": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "folder": {"dataType":"string","required":true},
            "description": {"dataType":"string"},
            "coverSrc": {"dataType":"string","required":true},
            "metadataFetchedAt": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "internationalNamesAt": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "fileTags": {"dataType":"union","subSchemas":[{"ref":"AlbumFileTags"},{"dataType":"enum","enums":[null]}]},
            "embeddedCoverHash": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "songs": {"dataType":"array","array":{"dataType":"refObject","ref":"Song"},"required":true},
            "albumArtists": {"dataType":"array","array":{"dataType":"refObject","ref":"AlbumArtist"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "Artist": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "name": {"dataType":"string","required":true},
            "description": {"dataType":"string"},
            "imageSrc": {"dataType":"string"},
            "metadataFetchedAt": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "AlbumArtist": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "album": {"ref":"Album","required":true},
            "artist": {"ref":"Artist","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_Album-or-null_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"union","subSchemas":[{"ref":"Album"},{"dataType":"enum","enums":[null]}]},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicVideo": {
        "dataType": "refObject",
        "properties": {
            "songId": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "subtitle": {"dataType":"string"},
            "year": {"dataType":"double"},
            "src": {"dataType":"string","required":true},
            "type": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MusicVideo-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"MusicVideo"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LyricsTiming": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["None"]},{"dataType":"enum","enums":["Line"]},{"dataType":"enum","enums":["Word"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SongLyricsTiming": {
        "dataType": "refObject",
        "properties": {
            "songId": {"dataType":"string","required":true},
            "timing": {"ref":"LyricsTiming","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_SongLyricsTiming-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"SongLyricsTiming"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LiveVersion": {
        "dataType": "refObject",
        "properties": {
            "songId": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "subtitle": {"dataType":"string"},
            "year": {"dataType":"double"},
            "src": {"dataType":"string","required":true},
            "extraType": {"dataType":"string"},
            "extraSubtitle": {"dataType":"string"},
            "videoId": {"dataType":"string"},
            "hasDolbyAtmos": {"dataType":"boolean"},
            "start": {"dataType":"double"},
            "end": {"dataType":"double"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_LiveVersion-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"LiveVersion"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_Album_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"Album"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateAlbumDTO": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string"},
            "year": {"dataType":"string"},
            "genres": {"dataType":"array","array":{"dataType":"string"}},
            "folder": {"dataType":"string"},
            "description": {"dataType":"string"},
            "coverSrc": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_Artist_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"Artist"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateArtistDTO": {
        "dataType": "refObject",
        "properties": {
            "name": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CollectionSummaryDTO": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "itemCount": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_CollectionSummaryDTO-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"CollectionSummaryDTO"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "Collection": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "description": {"dataType":"string"},
            "backgroundSrc": {"dataType":"string","required":true},
            "backgroundsUrls": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "coverSrc": {"dataType":"string","required":true},
            "coversUrls": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "numberOfItems": {"dataType":"double"},
            "musicPosterSrc": {"dataType":"string"},
            "showTitlesWithLogo": {"dataType":"boolean"},
            "shows": {"dataType":"array","array":{"dataType":"refObject","ref":"Series"},"required":true},
            "movies": {"dataType":"array","array":{"dataType":"refObject","ref":"Movie"},"required":true},
            "albums": {"dataType":"array","array":{"dataType":"refObject","ref":"Album"},"required":true},
            "songs": {"dataType":"array","array":{"dataType":"refObject","ref":"Song"}},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_Collection_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"Collection"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CreateCollectionWithItemDTO": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string","required":true},
            "description": {"dataType":"string"},
            "movieIds": {"dataType":"array","array":{"dataType":"string"}},
            "seriesIds": {"dataType":"array","array":{"dataType":"string"}},
            "albumIds": {"dataType":"array","array":{"dataType":"string"}},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicExtrasDTO": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string","required":true},
            "subtitle": {"dataType":"string"},
            "year": {"dataType":"double"},
            "src": {"dataType":"string","required":true},
            "type": {"dataType":"string","required":true},
            "albumId": {"dataType":"string"},
            "albumTitle": {"dataType":"string"},
            "albumYear": {"dataType":"string"},
            "albumIsSingle": {"dataType":"boolean"},
            "thumbnailSrc": {"dataType":"string"},
            "thumbnailPending": {"dataType":"boolean"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MusicExtrasDTO-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"MusicExtrasDTO"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ItemType": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["series"]},{"dataType":"enum","enums":["movie"]},{"dataType":"enum","enums":["album"]},{"dataType":"enum","enums":["collection"]},{"dataType":"enum","enums":["playlist"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LibraryItem": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "years": {"dataType":"string"},
            "coverSrc": {"dataType":"string"},
            "backgroundSrc": {"dataType":"string"},
            "images": {"dataType":"array","array":{"dataType":"string"}},
            "numberOfItems": {"dataType":"double","required":true},
            "order": {"dataType":"double","required":true},
            "watched": {"dataType":"boolean","required":true},
            "remainingItems": {"dataType":"double","required":true},
            "hasDolbyAtmos": {"dataType":"boolean"},
            "audioQuality": {"ref":"AudioQuality"},
            "analyzingFiles": {"dataType":"boolean","required":true},
            "type": {"ref":"ItemType","required":true},
            "details": {"dataType":"union","subSchemas":[{"ref":"DetailsData"},{"dataType":"enum","enums":[null]}],"required":true},
            "currentSeasonNumber": {"dataType":"double"},
            "collectionId": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CollectionContentDTO": {
        "dataType": "refObject",
        "properties": {
            "movies": {"dataType":"array","array":{"dataType":"refObject","ref":"LibraryItem"},"required":true},
            "series": {"dataType":"array","array":{"dataType":"refObject","ref":"LibraryItem"},"required":true},
            "albums": {"dataType":"array","array":{"dataType":"refObject","ref":"LibraryItem"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_CollectionContentDTO_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"CollectionContentDTO"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ReorderItemDTO": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["movie"]},{"dataType":"enum","enums":["movies"]},{"dataType":"enum","enums":["series"]},{"dataType":"enum","enums":["show"]},{"dataType":"enum","enums":["shows"]},{"dataType":"enum","enums":["album"]},{"dataType":"enum","enums":["albums"]}],"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ReorderContentDTO": {
        "dataType": "refObject",
        "properties": {
            "orderedItems": {"dataType":"array","array":{"dataType":"refObject","ref":"ReorderItemDTO"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_Collection-or-null_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"union","subSchemas":[{"ref":"Collection"},{"dataType":"enum","enums":[null]}]},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateCollectionDTO": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string"},
            "description": {"dataType":"string"},
            "backgroundSrc": {"dataType":"string"},
            "backgroundsUrls": {"dataType":"array","array":{"dataType":"string"}},
            "coverSrc": {"dataType":"string"},
            "coversUrls": {"dataType":"array","array":{"dataType":"string"}},
            "musicPosterSrc": {"dataType":"string"},
            "showTitlesWithLogo": {"dataType":"boolean"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_Episode-or-null_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"union","subSchemas":[{"ref":"Episode"},{"dataType":"enum","enums":[null]}]},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_Episode_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"Episode"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateEpisodeDTO": {
        "dataType": "refObject",
        "properties": {
            "name": {"dataType":"string","required":true},
            "nameLock": {"dataType":"boolean","required":true},
            "year": {"dataType":"string","required":true},
            "yearLock": {"dataType":"boolean","required":true},
            "overview": {"dataType":"string","required":true},
            "overviewLock": {"dataType":"boolean","required":true},
            "directedBy": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "directedByLock": {"dataType":"boolean","required":true},
            "writtenBy": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "writtenByLock": {"dataType":"boolean","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SetEpisodeWatchStateDTO": {
        "dataType": "refObject",
        "properties": {
            "state": {"dataType":"boolean","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LibraryType": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["Shows"]},{"dataType":"enum","enums":["Movies"]},{"dataType":"enum","enums":["Music"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "Pick_Library.Exclude_keyofLibrary.analyzedFiles-or-analyzedFolders__": {
        "dataType": "refAlias",
        "type": {"dataType":"nestedObjectLiteral","nestedProperties":{"series":{"dataType":"array","array":{"dataType":"refObject","ref":"Series"},"required":true},"id":{"dataType":"string","required":true},"name":{"dataType":"string","required":true},"language":{"dataType":"string","required":true},"type":{"ref":"LibraryType","required":true},"order":{"dataType":"double","required":true},"hidden":{"dataType":"boolean","required":true},"folders":{"dataType":"array","array":{"dataType":"string"},"required":true},"preferAudioLan":{"dataType":"string"},"preferSubLan":{"dataType":"string"},"subsMode":{"dataType":"string"},"backgroundSrc":{"dataType":"string","required":true},"movies":{"dataType":"array","array":{"dataType":"refObject","ref":"Movie"},"required":true},"albums":{"dataType":"array","array":{"dataType":"refObject","ref":"Album"},"required":true},"collections":{"dataType":"array","array":{"dataType":"refObject","ref":"Collection"},"required":true}},"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "Omit_Library.analyzedFiles-or-analyzedFolders_": {
        "dataType": "refAlias",
        "type": {"ref":"Pick_Library.Exclude_keyofLibrary.analyzedFiles-or-analyzedFolders__","validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LibrarySummary": {
        "dataType": "refAlias",
        "type": {"ref":"Omit_Library.analyzedFiles-or-analyzedFolders_","validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_LibrarySummary-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refAlias","ref":"LibrarySummary"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ScanProgress": {
        "dataType": "refObject",
        "properties": {
            "libraryId": {"dataType":"string","required":true},
            "libraryName": {"dataType":"string","required":true},
            "processed": {"dataType":"double","required":true},
            "total": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicDownloadProgress": {
        "dataType": "refObject",
        "properties": {
            "libraryId": {"dataType":"string","required":true},
            "libraryName": {"dataType":"string","required":true},
            "completed": {"dataType":"double","required":true},
            "total": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "QueuedScan": {
        "dataType": "refObject",
        "properties": {
            "libraryId": {"dataType":"string","required":true},
            "libraryName": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ScanActivity": {
        "dataType": "refObject",
        "properties": {
            "scan": {"dataType":"union","subSchemas":[{"ref":"ScanProgress"},{"dataType":"enum","enums":[null]}],"required":true},
            "music": {"dataType":"union","subSchemas":[{"ref":"MusicDownloadProgress"},{"dataType":"enum","enums":[null]}],"required":true},
            "queued": {"dataType":"array","array":{"dataType":"refObject","ref":"QueuedScan"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_ScanActivity_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"ScanActivity"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_LibrarySummary_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"LibrarySummary"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_LibraryItem-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"LibraryItem"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CreateLibraryDTO": {
        "dataType": "refObject",
        "properties": {
            "name": {"dataType":"string","required":true},
            "language": {"dataType":"string","required":true},
            "type": {"ref":"LibraryType","required":true},
            "folders": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "preferAudioLan": {"dataType":"string"},
            "preferSubLan": {"dataType":"string"},
            "subsMode": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ReorderLibrariesDTO": {
        "dataType": "refObject",
        "properties": {
            "orderedLibraryIds": {"dataType":"array","array":{"dataType":"string"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateLibraryDTO": {
        "dataType": "refObject",
        "properties": {
            "name": {"dataType":"string"},
            "language": {"dataType":"string"},
            "type": {"ref":"LibraryType"},
            "order": {"dataType":"double"},
            "hidden": {"dataType":"boolean"},
            "folders": {"dataType":"array","array":{"dataType":"string"}},
            "preferAudioLan": {"dataType":"string"},
            "preferSubLan": {"dataType":"string"},
            "subsMode": {"dataType":"string"},
            "backgroundSrc": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ReorderItemsDTO": {
        "dataType": "refObject",
        "properties": {
            "orderedItems": {"dataType":"array","array":{"dataType":"nestedObjectLiteral","nestedProperties":{"type":{"dataType":"string","required":true},"id":{"dataType":"string","required":true}}},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ChangeIdentificationDTO": {
        "dataType": "refObject",
        "properties": {
            "themdbId": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_Movie_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"Movie"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateMovieDTO": {
        "dataType": "refObject",
        "properties": {
            "name": {"dataType":"string"},
            "nameLock": {"dataType":"boolean"},
            "overview": {"dataType":"string"},
            "overviewLock": {"dataType":"boolean"},
            "year": {"dataType":"string"},
            "yearLock": {"dataType":"boolean"},
            "tagline": {"dataType":"string"},
            "taglineLock": {"dataType":"boolean"},
            "genres": {"dataType":"array","array":{"dataType":"string"}},
            "genresLock": {"dataType":"boolean"},
            "productionStudios": {"dataType":"array","array":{"dataType":"string"}},
            "productionStudiosLock": {"dataType":"boolean"},
            "directedBy": {"dataType":"array","array":{"dataType":"string"}},
            "directedByLock": {"dataType":"boolean"},
            "writtenBy": {"dataType":"array","array":{"dataType":"string"}},
            "writtenByLock": {"dataType":"boolean"},
            "creator": {"dataType":"array","array":{"dataType":"string"}},
            "creatorLock": {"dataType":"boolean"},
            "musicComposer": {"dataType":"array","array":{"dataType":"string"}},
            "musicComposerLock": {"dataType":"boolean"},
            "videoSrc": {"dataType":"string"},
            "musicSrc": {"dataType":"string"},
            "logoSrc": {"dataType":"string"},
            "showTitleWithLogo": {"dataType":"union","subSchemas":[{"dataType":"boolean"},{"dataType":"enum","enums":[null]}]},
            "logosUrls": {"dataType":"array","array":{"dataType":"string"}},
            "backgroundSrc": {"dataType":"string"},
            "backgroundsUrls": {"dataType":"array","array":{"dataType":"string"}},
            "coverSrc": {"dataType":"string"},
            "coversUrls": {"dataType":"array","array":{"dataType":"string"}},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SetMovieWatchStateDTO": {
        "dataType": "refObject",
        "properties": {
            "watched": {"dataType":"boolean","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MovieResult": {
        "dataType": "refObject",
        "properties": {
            "poster_path": {"dataType":"string"},
            "adult": {"dataType":"boolean"},
            "overview": {"dataType":"string"},
            "release_date": {"dataType":"string"},
            "genre_ids": {"dataType":"array","array":{"dataType":"double"}},
            "id": {"dataType":"double"},
            "media_type": {"dataType":"enum","enums":["movie"],"required":true},
            "original_title": {"dataType":"string"},
            "original_language": {"dataType":"string"},
            "title": {"dataType":"string"},
            "backdrop_path": {"dataType":"string"},
            "popularity": {"dataType":"double"},
            "vote_count": {"dataType":"double"},
            "video": {"dataType":"boolean"},
            "vote_average": {"dataType":"double"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MovieResult-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"MovieResult"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "PlayList": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "userId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "libraryId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "folder": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "title": {"dataType":"string","required":true},
            "description": {"dataType":"string"},
            "coverSrc": {"dataType":"string"},
            "customOrder": {"dataType":"boolean"},
            "order": {"dataType":"double"},
            "images": {"dataType":"array","array":{"dataType":"string"}},
            "songs": {"dataType":"array","array":{"dataType":"refObject","ref":"Song"}},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_PlayList-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"PlayList"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ReorderPlayListsDTO": {
        "dataType": "refObject",
        "properties": {
            "orderedPlayListIds": {"dataType":"array","array":{"dataType":"string"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_PlayList_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"PlayList"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CreatePlayListDTO": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string","required":true},
            "description": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdatePlayListDTO": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string"},
            "description": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "AddSongToPlaylistDTO": {
        "dataType": "refObject",
        "properties": {
            "songId": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ReorderPlayListSongsDTO": {
        "dataType": "refObject",
        "properties": {
            "orderedSongIds": {"dataType":"array","array":{"dataType":"string"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_Season_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"Season"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "IncludeType": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["none"]},{"dataType":"enum","enums":["few"]},{"dataType":"enum","enums":["all"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateSeasonDTO": {
        "dataType": "refObject",
        "properties": {
            "name": {"dataType":"string"},
            "nameLock": {"dataType":"boolean"},
            "year": {"dataType":"string"},
            "yearLock": {"dataType":"boolean"},
            "overview": {"dataType":"string"},
            "overviewLock": {"dataType":"boolean"},
            "seasonNumber": {"dataType":"double"},
            "backgroundSrc": {"dataType":"string"},
            "backgroundsUrls": {"dataType":"array","array":{"dataType":"string"}},
            "videoSrc": {"dataType":"string"},
            "musicSrc": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SetSeasonWatchStateDTO": {
        "dataType": "refObject",
        "properties": {
            "watched": {"dataType":"boolean","required":true},
            "userId": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "RefreshMetadataDTO": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateShowIdDTO": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "themdbId": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateEpisodeGroupDTO": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "themdbId": {"dataType":"double","required":true},
            "episodeGroupId": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_Series_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"Series"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateSeriesDTO": {
        "dataType": "refObject",
        "properties": {
            "name": {"dataType":"string"},
            "nameLock": {"dataType":"boolean"},
            "overview": {"dataType":"string"},
            "overviewLock": {"dataType":"boolean"},
            "year": {"dataType":"string"},
            "yearLock": {"dataType":"boolean"},
            "score": {"dataType":"double"},
            "tagline": {"dataType":"string"},
            "taglineLock": {"dataType":"boolean"},
            "logoSrc": {"dataType":"string"},
            "logosUrls": {"dataType":"array","array":{"dataType":"string"}},
            "coverSrc": {"dataType":"string"},
            "coversUrls": {"dataType":"array","array":{"dataType":"string"}},
            "productionStudios": {"dataType":"array","array":{"dataType":"string"}},
            "productionStudiosLock": {"dataType":"boolean"},
            "creator": {"dataType":"array","array":{"dataType":"string"}},
            "creatorLock": {"dataType":"boolean"},
            "musicComposer": {"dataType":"array","array":{"dataType":"string"}},
            "musicComposerLock": {"dataType":"boolean"},
            "genres": {"dataType":"array","array":{"dataType":"string"}},
            "genresLock": {"dataType":"boolean"},
            "preferAudioLan": {"dataType":"string"},
            "preferSubLan": {"dataType":"string"},
            "subsMode": {"dataType":"string"},
            "folder": {"dataType":"string"},
            "episodeGroupId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "analyzingFiles": {"dataType":"boolean"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SetSeriesWatchStateDTO": {
        "dataType": "refObject",
        "properties": {
            "watched": {"dataType":"boolean","required":true},
            "userId": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "TvResult": {
        "dataType": "refObject",
        "properties": {
            "poster_path": {"dataType":"string"},
            "popularity": {"dataType":"double"},
            "id": {"dataType":"double"},
            "overview": {"dataType":"string"},
            "backdrop_path": {"dataType":"string"},
            "vote_average": {"dataType":"double"},
            "media_type": {"dataType":"enum","enums":["tv"],"required":true},
            "first_air_date": {"dataType":"string"},
            "origin_country": {"dataType":"array","array":{"dataType":"string"}},
            "genre_ids": {"dataType":"array","array":{"dataType":"double"}},
            "original_language": {"dataType":"string"},
            "vote_count": {"dataType":"double"},
            "name": {"dataType":"string"},
            "original_name": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_TvResult-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"TvResult"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "Network": {
        "dataType": "refObject",
        "properties": {
            "name": {"dataType":"string"},
            "id": {"dataType":"double"},
            "logo_path": {"dataType":"string"},
            "origin_country": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "TvEpisodeGroupsResponse": {
        "dataType": "refObject",
        "properties": {
            "results": {"dataType":"array","array":{"dataType":"nestedObjectLiteral","nestedProperties":{"network":{"dataType":"union","subSchemas":[{"dataType":"enum","enums":[null]},{"ref":"Network"}]},"name":{"dataType":"string"},"id":{"dataType":"string"},"group_count":{"dataType":"double"},"episode_count":{"dataType":"double"},"description":{"dataType":"string"}}}},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_TvEpisodeGroupsResponse-or-null_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"union","subSchemas":[{"ref":"TvEpisodeGroupsResponse"},{"dataType":"enum","enums":[null]}]},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicArtistRef": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "name": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicAlbumSummary": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "libraryId": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "year": {"dataType":"string","required":true},
            "genres": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "coverSrc": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "artists": {"dataType":"array","array":{"dataType":"refObject","ref":"MusicArtistRef"},"required":true},
            "songCount": {"dataType":"double","required":true},
            "hasDolbyAtmos": {"dataType":"boolean","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MusicAlbumSummary-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"MusicAlbumSummary"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicTrack": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "artists": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "albumId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "albumTitle": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "albumArtists": {"dataType":"array","array":{"dataType":"refObject","ref":"MusicArtistRef"},"required":true},
            "coverSrc": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "year": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "duration": {"dataType":"double","required":true},
            "trackNumber": {"dataType":"double","required":true},
            "discNumber": {"dataType":"double","required":true},
            "codec": {"dataType":"string","required":true},
            "hasDolbyAtmos": {"dataType":"boolean","required":true},
            "isLossless": {"dataType":"boolean","required":true},
            "hasLyrics": {"dataType":"boolean"},
            "source": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["library"]},{"dataType":"enum","enums":["catalog"]}]},
            "catalogId": {"dataType":"string"},
            "catalogAlbumId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "catalogArtistId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "explicit": {"dataType":"boolean"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicAlbumDetail": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "libraryId": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "year": {"dataType":"string","required":true},
            "genres": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "coverSrc": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "artists": {"dataType":"array","array":{"dataType":"refObject","ref":"MusicArtistRef"},"required":true},
            "songCount": {"dataType":"double","required":true},
            "hasDolbyAtmos": {"dataType":"boolean","required":true},
            "description": {"dataType":"string","required":true},
            "folder": {"dataType":"string","required":true},
            "hasAnimatedArtwork": {"dataType":"boolean","required":true},
            "totalDuration": {"dataType":"double","required":true},
            "isLossless": {"dataType":"boolean","required":true},
            "tracks": {"dataType":"array","array":{"dataType":"refObject","ref":"MusicTrack"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MusicAlbumDetail_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"MusicAlbumDetail"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicArtistSummary": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "name": {"dataType":"string","required":true},
            "albumCount": {"dataType":"double","required":true},
            "imageSrc": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MusicArtistSummary-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"MusicArtistSummary"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicArtistDetail": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "name": {"dataType":"string","required":true},
            "albumCount": {"dataType":"double","required":true},
            "imageSrc": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "albums": {"dataType":"array","array":{"dataType":"refObject","ref":"MusicAlbumSummary"},"required":true},
            "tracks": {"dataType":"array","array":{"dataType":"refObject","ref":"MusicTrack"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MusicArtistDetail_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"MusicArtistDetail"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicPage_MusicTrack_": {
        "dataType": "refObject",
        "properties": {
            "items": {"dataType":"array","array":{"dataType":"refObject","ref":"MusicTrack"},"required":true},
            "total": {"dataType":"double","required":true},
            "offset": {"dataType":"double","required":true},
            "limit": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MusicPage_MusicTrack__": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"MusicPage_MusicTrack_"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicPlaylistSummary": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "description": {"dataType":"string","required":true},
            "coverSrc": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "images": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "songCount": {"dataType":"double","required":true},
            "isFolderPlaylist": {"dataType":"boolean","required":true},
            "canEdit": {"dataType":"boolean","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MusicPlaylistSummary-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"MusicPlaylistSummary"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicPlaylistDetail": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "description": {"dataType":"string","required":true},
            "coverSrc": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "images": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "songCount": {"dataType":"double","required":true},
            "isFolderPlaylist": {"dataType":"boolean","required":true},
            "canEdit": {"dataType":"boolean","required":true},
            "tracks": {"dataType":"array","array":{"dataType":"refObject","ref":"MusicTrack"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MusicPlaylistDetail_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"MusicPlaylistDetail"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MusicPlaylistSummary_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"MusicPlaylistSummary"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CreatePlaylistRequest": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string","required":true},
            "description": {"dataType":"string"},
            "songIds": {"dataType":"array","array":{"dataType":"string"}},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdatePlaylistRequest": {
        "dataType": "refObject",
        "properties": {
            "title": {"dataType":"string"},
            "description": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "PlayContextType": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["album"]},{"dataType":"enum","enums":["playlist"]},{"dataType":"enum","enums":["artist"]},{"dataType":"enum","enums":["catalog-album"]},{"dataType":"enum","enums":["catalog-artist"]},{"dataType":"enum","enums":["catalog-playlist"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "PlayContext": {
        "dataType": "refObject",
        "properties": {
            "type": {"ref":"PlayContextType","required":true},
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "subtitle": {"dataType":"string"},
            "imageSrc": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "PlayEventInput": {
        "dataType": "refObject",
        "properties": {
            "songId": {"dataType":"string"},
            "catalogTrackId": {"dataType":"string"},
            "playedAt": {"dataType":"double","required":true},
            "playedMs": {"dataType":"double","required":true},
            "completed": {"dataType":"boolean","required":true},
            "artists": {"dataType":"array","array":{"dataType":"string"}},
            "context": {"ref":"PlayContext"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "RecentlyPlayedItem": {
        "dataType": "refObject",
        "properties": {
            "type": {"ref":"PlayContextType","required":true},
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "subtitle": {"dataType":"string"},
            "imageSrc": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}]},
            "playedAt": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_RecentlyPlayedItem-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"RecentlyPlayedItem"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicStreamMode": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["passthrough"]},{"dataType":"enum","enums":["remux"]},{"dataType":"enum","enums":["transcode"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicStreamDescriptor": {
        "dataType": "refObject",
        "properties": {
            "url": {"dataType":"string","required":true},
            "mode": {"ref":"MusicStreamMode","required":true},
            "variant": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["original"]},{"dataType":"enum","enums":["atmos"]}],"required":true},
            "codec": {"dataType":"string","required":true},
            "container": {"dataType":"string","required":true},
            "channels": {"dataType":"double","required":true},
            "isAtmos": {"dataType":"boolean","required":true},
            "isLossless": {"dataType":"boolean","required":true},
            "mimeType": {"dataType":"string","required":true},
            "expiresAt": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MusicStreamDescriptor_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"MusicStreamDescriptor"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicStreamVariant": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["auto"]},{"dataType":"enum","enums":["original"]},{"dataType":"enum","enums":["atmos"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicClientProfile": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["ios"]},{"dataType":"enum","enums":["android"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicStreamRequest": {
        "dataType": "refObject",
        "properties": {
            "variant": {"ref":"MusicStreamVariant"},
            "profile": {"ref":"MusicClientProfile"},
            "preferAtmos": {"dataType":"boolean"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicDownloadState": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["queued"]},{"dataType":"enum","enums":["downloading"]},{"dataType":"enum","enums":["tagging"]},{"dataType":"enum","enums":["importing"]},{"dataType":"enum","enums":["done"]},{"dataType":"enum","enums":["failed"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "MusicDownloadJob": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "catalogTrackId": {"dataType":"string","required":true},
            "catalogAlbumId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "title": {"dataType":"string","required":true},
            "artist": {"dataType":"string","required":true},
            "album": {"dataType":"string","required":true},
            "coverUrl": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "state": {"ref":"MusicDownloadState","required":true},
            "error": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "songId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "createdAt": {"dataType":"double","required":true},
            "updatedAt": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_MusicDownloadJob-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"MusicDownloadJob"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "AddToLibraryBody": {
        "dataType": "refObject",
        "properties": {
            "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["track"]},{"dataType":"enum","enums":["album"]}],"required":true},
            "catalogId": {"dataType":"string","required":true},
            "libraryId": {"dataType":"string"},
            "addToPlaylistId": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CatalogArtistRef": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "name": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "LibraryMatch": {
        "dataType": "refObject",
        "properties": {
            "songId": {"dataType":"string"},
            "albumId": {"dataType":"string"},
            "artistId": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CatalogTrack": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "artists": {"dataType":"array","array":{"dataType":"refObject","ref":"CatalogArtistRef"},"required":true},
            "albumId": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "albumTitle": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "coverUrl": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "duration": {"dataType":"double","required":true},
            "trackNumber": {"dataType":"double","required":true},
            "discNumber": {"dataType":"double","required":true},
            "explicit": {"dataType":"boolean","required":true},
            "isrc": {"dataType":"string"},
            "releaseDate": {"dataType":"string"},
            "libraryMatch": {"dataType":"union","subSchemas":[{"ref":"LibraryMatch"},{"dataType":"enum","enums":[null]}],"required":true},
            "downloadState": {"dataType":"union","subSchemas":[{"ref":"MusicDownloadState"},{"dataType":"enum","enums":[null]}]},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CatalogRecordType": {
        "dataType": "refAlias",
        "type": {"dataType":"union","subSchemas":[{"dataType":"enum","enums":["album"]},{"dataType":"enum","enums":["single"]},{"dataType":"enum","enums":["ep"]},{"dataType":"enum","enums":["compile"]}],"validators":{}},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CatalogAlbum": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "artist": {"ref":"CatalogArtistRef","required":true},
            "coverUrl": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "releaseDate": {"dataType":"string","required":true},
            "recordType": {"ref":"CatalogRecordType","required":true},
            "trackCount": {"dataType":"double","required":true},
            "explicit": {"dataType":"boolean","required":true},
            "libraryMatch": {"dataType":"union","subSchemas":[{"ref":"LibraryMatch"},{"dataType":"enum","enums":[null]}],"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CatalogArtist": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "name": {"dataType":"string","required":true},
            "pictureUrl": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "fans": {"dataType":"double","required":true},
            "libraryMatch": {"dataType":"union","subSchemas":[{"ref":"LibraryMatch"},{"dataType":"enum","enums":[null]}],"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CatalogSearchResult": {
        "dataType": "refObject",
        "properties": {
            "tracks": {"dataType":"array","array":{"dataType":"refObject","ref":"CatalogTrack"},"required":true},
            "albums": {"dataType":"array","array":{"dataType":"refObject","ref":"CatalogAlbum"},"required":true},
            "artists": {"dataType":"array","array":{"dataType":"refObject","ref":"CatalogArtist"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_CatalogSearchResult_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"CatalogSearchResult"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CatalogShelf": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "subtitle": {"dataType":"string"},
            "tracks": {"dataType":"array","array":{"dataType":"refObject","ref":"CatalogTrack"}},
            "albums": {"dataType":"array","array":{"dataType":"refObject","ref":"CatalogAlbum"}},
            "artists": {"dataType":"array","array":{"dataType":"refObject","ref":"CatalogArtist"}},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CatalogHome": {
        "dataType": "refObject",
        "properties": {
            "shelves": {"dataType":"array","array":{"dataType":"refObject","ref":"CatalogShelf"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_CatalogHome_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"CatalogHome"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_CatalogTrack_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"CatalogTrack"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CatalogAlbumDetail": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "artist": {"ref":"CatalogArtistRef","required":true},
            "coverUrl": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "releaseDate": {"dataType":"string","required":true},
            "recordType": {"ref":"CatalogRecordType","required":true},
            "trackCount": {"dataType":"double","required":true},
            "explicit": {"dataType":"boolean","required":true},
            "libraryMatch": {"dataType":"union","subSchemas":[{"ref":"LibraryMatch"},{"dataType":"enum","enums":[null]}],"required":true},
            "genres": {"dataType":"array","array":{"dataType":"string"},"required":true},
            "label": {"dataType":"string","required":true},
            "duration": {"dataType":"double","required":true},
            "tracks": {"dataType":"array","array":{"dataType":"refObject","ref":"CatalogTrack"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_CatalogAlbumDetail_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"CatalogAlbumDetail"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "CatalogArtistDetail": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "name": {"dataType":"string","required":true},
            "pictureUrl": {"dataType":"union","subSchemas":[{"dataType":"string"},{"dataType":"enum","enums":[null]}],"required":true},
            "fans": {"dataType":"double","required":true},
            "libraryMatch": {"dataType":"union","subSchemas":[{"ref":"LibraryMatch"},{"dataType":"enum","enums":[null]}],"required":true},
            "topTracks": {"dataType":"array","array":{"dataType":"refObject","ref":"CatalogTrack"},"required":true},
            "albums": {"dataType":"array","array":{"dataType":"refObject","ref":"CatalogAlbum"},"required":true},
            "singles": {"dataType":"array","array":{"dataType":"refObject","ref":"CatalogAlbum"},"required":true},
            "related": {"dataType":"array","array":{"dataType":"refObject","ref":"CatalogArtist"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_CatalogArtistDetail_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"CatalogArtistDetail"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_CatalogTrack-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"CatalogTrack"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "SourceCandidateDTO": {
        "dataType": "refObject",
        "properties": {
            "videoId": {"dataType":"string","required":true},
            "title": {"dataType":"string","required":true},
            "channel": {"dataType":"string","required":true},
            "duration": {"dataType":"double","required":true},
            "score": {"dataType":"double","required":true},
            "isCurrent": {"dataType":"boolean","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_SourceCandidateDTO-Array_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"dataType":"array","array":{"dataType":"refObject","ref":"SourceCandidateDTO"}},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ServerUserDTO": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "username": {"dataType":"string","required":true},
            "avatar": {"dataType":"string"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ServerPublicInfoResponse": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "name": {"dataType":"string","required":true},
            "users": {"dataType":"array","array":{"dataType":"refObject","ref":"ServerUserDTO"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_ServerPublicInfoResponse_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"ServerPublicInfoResponse"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ServerStatusResponse": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "name": {"dataType":"string","required":true},
            "status": {"dataType":"string","required":true},
            "users": {"dataType":"array","array":{"dataType":"refObject","ref":"ServerUserDTO"},"required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_ServerStatusResponse_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"ServerStatusResponse"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ServerConfigResponse": {
        "dataType": "refObject",
        "properties": {
            "key": {"dataType":"string"},
            "value": {"dataType":"any"},
        },
        "additionalProperties": {"dataType":"any"},
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_ServerConfigResponse_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"ServerConfigResponse"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ServerConfigDTO": {
        "dataType": "refObject",
        "properties": {
            "smartScan": {"dataType":"boolean","required":true},
            "smartScanPeriod": {"dataType":"string","required":true},
            "generateChapters": {"dataType":"string","required":true},
            "autoSelectTracks": {"dataType":"boolean","required":true},
            "preferAudioLan": {"dataType":"string","required":true},
            "preferSubsLan": {"dataType":"string","required":true},
            "subsMode": {"dataType":"string","required":true},
            "tempTranscodeFolder": {"dataType":"string","required":true},
            "transcodeBuffer": {"dataType":"double","required":true},
            "transcodePreset": {"dataType":"string","required":true},
            "maxTranscodeProcesses": {"dataType":"double","required":true},
            "automaticUpdates": {"dataType":"boolean","required":true},
            "normalizeMusicVolume": {"dataType":"boolean","required":true},
            "musicTargetLufs": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_ServerConfigDTO_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"ServerConfigDTO"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateServerConfigDTO": {
        "dataType": "refObject",
        "properties": {
            "smartScan": {"dataType":"boolean"},
            "smartScanPeriod": {"dataType":"string"},
            "generateChapters": {"dataType":"string"},
            "autoSelectTracks": {"dataType":"boolean"},
            "preferAudioLan": {"dataType":"string"},
            "preferSubsLan": {"dataType":"string"},
            "subsMode": {"dataType":"string"},
            "tempTranscodeFolder": {"dataType":"string"},
            "transcodeBuffer": {"dataType":"double"},
            "transcodePreset": {"dataType":"string"},
            "maxTranscodeProcesses": {"dataType":"double"},
            "automaticUpdates": {"dataType":"boolean"},
            "normalizeMusicVolume": {"dataType":"boolean"},
            "musicTargetLufs": {"dataType":"double"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "Server": {
        "dataType": "refObject",
        "properties": {
            "id": {"dataType":"string","required":true},
            "name": {"dataType":"string","required":true},
            "httpPort": {"dataType":"double","required":true},
            "httpsPort": {"dataType":"double","required":true},
            "tunnelEnabled": {"dataType":"boolean","required":true},
            "tunnelUrl": {"dataType":"string"},
            "httpsEnabled": {"dataType":"boolean","required":true},
            "sslCertPath": {"dataType":"string"},
            "sslKeyPath": {"dataType":"string"},
            "sslPassword": {"dataType":"string"},
            "customUrl": {"dataType":"string"},
            "proxyHosts": {"dataType":"string"},
            "forceHttps": {"dataType":"boolean","required":true},
            "allowRemoteConnections": {"dataType":"boolean","required":true},
            "remoteIpFilter": {"dataType":"string"},
            "remoteIpFilterMode": {"dataType":"string","required":true},
            "enableAutoPortMapping": {"dataType":"boolean","required":true},
            "publicHttpPort": {"dataType":"double","required":true},
            "publicHttpsPort": {"dataType":"double","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "ApiResponse_Server_": {
        "dataType": "refObject",
        "properties": {
            "success": {"dataType":"boolean","required":true},
            "message": {"dataType":"string","required":true},
            "data": {"dataType":"union","subSchemas":[{"ref":"Server"},{"dataType":"enum","enums":[null]}],"required":true},
            "timestamp": {"dataType":"string","required":true},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
    "UpdateServerDTO": {
        "dataType": "refObject",
        "properties": {
            "name": {"dataType":"string"},
            "httpPort": {"dataType":"double"},
            "httpsPort": {"dataType":"double"},
            "tunnelEnabled": {"dataType":"boolean"},
            "tunnelUrl": {"dataType":"string"},
            "httpsEnabled": {"dataType":"boolean"},
            "sslCertPath": {"dataType":"string"},
            "sslKeyPath": {"dataType":"string"},
            "sslPassword": {"dataType":"string"},
            "customUrl": {"dataType":"string"},
            "proxyHosts": {"dataType":"string"},
            "forceHttps": {"dataType":"boolean"},
            "allowRemoteConnections": {"dataType":"boolean"},
            "remoteIpFilter": {"dataType":"string"},
            "remoteIpFilterMode": {"dataType":"string"},
            "enableAutoPortMapping": {"dataType":"boolean"},
            "publicHttpPort": {"dataType":"double"},
            "publicHttpsPort": {"dataType":"double"},
        },
        "additionalProperties": false,
    },
    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
};
const templateService = new ExpressTemplateService(models, {"noImplicitAdditionalProperties":"throw-on-extras","bodyCoercion":true});

// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa




export function RegisterRoutes(app: Router,opts?:{multer?:ReturnType<typeof multer>}) {

    // ###########################################################################################################
    //  NOTE: If you do not see routes for all of your controllers in this file, then you might not have informed tsoa of where to look
    //      Please look into the "controllerPathGlobs" config option described in the readme: https://github.com/lukeautry/tsoa
    // ###########################################################################################################

    const upload = opts?.multer ||  multer({"limits":{"fileSize":8388608}});

    
        const argsWatchListController_updateWatchState: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"UpdateWatchStateDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.patch('/api/watch-lists/watch-state',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(WatchListController)),
            ...(fetchMiddlewares<RequestHandler>(WatchListController.prototype.updateWatchState)),

            async function WatchListController_updateWatchState(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsWatchListController_updateWatchState, request, response });

                const controller = new WatchListController();

              await templateService.apiHandler({
                methodName: 'updateWatchState',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsContinueWatchingController_getVideos: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/continue-watching',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ContinueWatchingController)),
            ...(fetchMiddlewares<RequestHandler>(ContinueWatchingController.prototype.getVideos)),

            async function ContinueWatchingController_getVideos(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsContinueWatchingController_getVideos, request, response });

                const controller = new ContinueWatchingController();

              await templateService.apiHandler({
                methodName: 'getVideos',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_createPlaybackSession: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"PlaybackSessionDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/video-streaming/sessions',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.createPlaybackSession)),

            async function VideoStreamingController_createPlaybackSession(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_createPlaybackSession, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'createPlaybackSession',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_speedTest: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/video-streaming/speed-test',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.speedTest)),

            async function VideoStreamingController_speedTest(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_speedTest, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'speedTest',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_changeSessionQuality: Record<string, TsoaRoute.ParameterSchema> = {
                sessionId: {"in":"path","name":"sessionId","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"SessionQualityDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/video-streaming/sessions/:sessionId/quality',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.changeSessionQuality)),

            async function VideoStreamingController_changeSessionQuality(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_changeSessionQuality, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'changeSessionQuality',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_closePlaybackSession: Record<string, TsoaRoute.ParameterSchema> = {
                sessionId: {"in":"path","name":"sessionId","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.delete('/api/video-streaming/sessions/:sessionId',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.closePlaybackSession)),

            async function VideoStreamingController_closePlaybackSession(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_closePlaybackSession, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'closePlaybackSession',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_prepareSessionSubtitle: Record<string, TsoaRoute.ParameterSchema> = {
                sessionId: {"in":"path","name":"sessionId","required":true,"dataType":"string"},
                streamIndex: {"in":"path","name":"streamIndex","required":true,"dataType":"double"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/video-streaming/sessions/:sessionId/subtitles/:streamIndex',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.prepareSessionSubtitle)),

            async function VideoStreamingController_prepareSessionSubtitle(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_prepareSessionSubtitle, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'prepareSessionSubtitle',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_streamSessionFile: Record<string, TsoaRoute.ParameterSchema> = {
                sessionId: {"in":"path","name":"sessionId","required":true,"dataType":"string"},
                file: {"in":"path","name":"file","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/video-streaming/hls/:sessionId/:file',
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.streamSessionFile)),

            async function VideoStreamingController_streamSessionFile(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_streamSessionFile, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'streamSessionFile',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_getVideoUrl: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"VideoUrlDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/video-streaming/passthrough-url',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.getVideoUrl)),

            async function VideoStreamingController_getVideoUrl(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_getVideoUrl, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'getVideoUrl',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_getSubtitleFiles: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
                videoId: {"in":"query","name":"videoId","dataType":"string"},
                filePath: {"in":"query","name":"filePath","dataType":"string"},
                collectionId: {"in":"query","name":"collectionId","dataType":"string"},
                albumId: {"in":"query","name":"albumId","dataType":"string"},
                playlistId: {"in":"query","name":"playlistId","dataType":"string"},
        };
        app.get('/api/video-streaming/subtitle-files',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.getSubtitleFiles)),

            async function VideoStreamingController_getSubtitleFiles(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_getSubtitleFiles, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'getSubtitleFiles',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_getSubtitleFileContent: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
                suffix: {"in":"query","name":"suffix","required":true,"dataType":"string"},
                videoId: {"in":"query","name":"videoId","dataType":"string"},
                filePath: {"in":"query","name":"filePath","dataType":"string"},
                collectionId: {"in":"query","name":"collectionId","dataType":"string"},
                albumId: {"in":"query","name":"albumId","dataType":"string"},
                playlistId: {"in":"query","name":"playlistId","dataType":"string"},
        };
        app.get('/api/video-streaming/subtitle-files/content',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.getSubtitleFileContent)),

            async function VideoStreamingController_getSubtitleFileContent(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_getSubtitleFileContent, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'getSubtitleFileContent',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_saveSubtitleFile: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"SaveSubtitleFileDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.put('/api/video-streaming/subtitle-files',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.saveSubtitleFile)),

            async function VideoStreamingController_saveSubtitleFile(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_saveSubtitleFile, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'saveSubtitleFile',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_deleteSubtitleFile: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
                suffix: {"in":"query","name":"suffix","required":true,"dataType":"string"},
                videoId: {"in":"query","name":"videoId","dataType":"string"},
                filePath: {"in":"query","name":"filePath","dataType":"string"},
                collectionId: {"in":"query","name":"collectionId","dataType":"string"},
                albumId: {"in":"query","name":"albumId","dataType":"string"},
                playlistId: {"in":"query","name":"playlistId","dataType":"string"},
        };
        app.delete('/api/video-streaming/subtitle-files',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.deleteSubtitleFile)),

            async function VideoStreamingController_deleteSubtitleFile(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_deleteSubtitleFile, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'deleteSubtitleFile',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_getVolumeGain: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"VideoVolumeGainDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/video-streaming/volume-gain',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.getVolumeGain)),

            async function VideoStreamingController_getVolumeGain(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_getVolumeGain, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'getVolumeGain',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_getSubtitleUrl: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"SubtitleUrlDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/video-streaming/subtitle-url',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.getSubtitleUrl)),

            async function VideoStreamingController_getSubtitleUrl(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_getSubtitleUrl, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'getSubtitleUrl',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_streamSubtitleFile: Record<string, TsoaRoute.ParameterSchema> = {
                _name: {"in":"path","name":"_name","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/video-streaming/subtitle/:_name',
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.streamSubtitleFile)),

            async function VideoStreamingController_streamSubtitleFile(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_streamSubtitleFile, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'streamSubtitleFile',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideoStreamingController_streamVideoFile: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/video-streaming/passthrough',
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController)),
            ...(fetchMiddlewares<RequestHandler>(VideoStreamingController.prototype.streamVideoFile)),

            async function VideoStreamingController_streamVideoFile(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideoStreamingController_streamVideoFile, request, response });

                const controller = new VideoStreamingController();

              await templateService.apiHandler({
                methodName: 'streamVideoFile',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideosController_getVideoThumbnail: Record<string, TsoaRoute.ParameterSchema> = {
                url: {"in":"query","name":"url","required":true,"dataType":"string"},
                time: {"in":"query","name":"time","dataType":"string"},
        };
        app.get('/api/videos/thumbnail',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideosController)),
            ...(fetchMiddlewares<RequestHandler>(VideosController.prototype.getVideoThumbnail)),

            async function VideosController_getVideoThumbnail(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideosController_getVideoThumbnail, request, response });

                const controller = new VideosController();

              await templateService.apiHandler({
                methodName: 'getVideoThumbnail',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideosController_getSubsFromVideo: Record<string, TsoaRoute.ParameterSchema> = {
                videoPathParam: {"in":"query","name":"videoPathParam","required":true,"dataType":"string"},
                trackId: {"in":"query","name":"trackId","required":true,"dataType":"double"},
                startTime: {"in":"query","name":"startTime","dataType":"double"},
        };
        app.get('/api/videos/subtitles',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideosController)),
            ...(fetchMiddlewares<RequestHandler>(VideosController.prototype.getSubsFromVideo)),

            async function VideosController_getSubsFromVideo(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideosController_getSubsFromVideo, request, response });

                const controller = new VideosController();

              await templateService.apiHandler({
                methodName: 'getSubsFromVideo',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideosController_get: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/videos/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideosController)),
            ...(fetchMiddlewares<RequestHandler>(VideosController.prototype.get)),

            async function VideosController_get(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideosController_get, request, response });

                const controller = new VideosController();

              await templateService.apiHandler({
                methodName: 'get',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideosController_getByEpisodeId: Record<string, TsoaRoute.ParameterSchema> = {
                episodeId: {"in":"path","name":"episodeId","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/videos/by-episode/:episodeId',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideosController)),
            ...(fetchMiddlewares<RequestHandler>(VideosController.prototype.getByEpisodeId)),

            async function VideosController_getByEpisodeId(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideosController_getByEpisodeId, request, response });

                const controller = new VideosController();

              await templateService.apiHandler({
                methodName: 'getByEpisodeId',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideosController_getPlaybackInfo: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/videos/playback-info/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideosController)),
            ...(fetchMiddlewares<RequestHandler>(VideosController.prototype.getPlaybackInfo)),

            async function VideosController_getPlaybackInfo(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideosController_getPlaybackInfo, request, response });

                const controller = new VideosController();

              await templateService.apiHandler({
                methodName: 'getPlaybackInfo',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideosController_setTrackSelection: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"SetVideoTrackSelectionDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.patch('/api/videos/:id/track-selection',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideosController)),
            ...(fetchMiddlewares<RequestHandler>(VideosController.prototype.setTrackSelection)),

            async function VideosController_setTrackSelection(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideosController_setTrackSelection, request, response });

                const controller = new VideosController();

              await templateService.apiHandler({
                methodName: 'setTrackSelection',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideosController_update: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdateVideoDTO"},
        };
        app.patch('/api/videos/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideosController)),
            ...(fetchMiddlewares<RequestHandler>(VideosController.prototype.update)),

            async function VideosController_update(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideosController_update, request, response });

                const controller = new VideosController();

              await templateService.apiHandler({
                methodName: 'update',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideosController_delete: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.delete('/api/videos/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideosController)),
            ...(fetchMiddlewares<RequestHandler>(VideosController.prototype.delete)),

            async function VideosController_delete(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideosController_delete, request, response });

                const controller = new VideosController();

              await templateService.apiHandler({
                methodName: 'delete',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideosController_updateMediaInfo: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/videos/:id/media-info',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideosController)),
            ...(fetchMiddlewares<RequestHandler>(VideosController.prototype.updateMediaInfo)),

            async function VideosController_updateMediaInfo(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideosController_updateMediaInfo, request, response });

                const controller = new VideosController();

              await templateService.apiHandler({
                methodName: 'updateMediaInfo',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideosController_setWatchState: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"SetVideoWatchStateDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/videos/:id/watch-state',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideosController)),
            ...(fetchMiddlewares<RequestHandler>(VideosController.prototype.setWatchState)),

            async function VideosController_setWatchState(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideosController_setWatchState, request, response });

                const controller = new VideosController();

              await templateService.apiHandler({
                methodName: 'setWatchState',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideosController_getSegments: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/videos/:id/segments',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideosController)),
            ...(fetchMiddlewares<RequestHandler>(VideosController.prototype.getSegments)),

            async function VideosController_getSegments(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideosController_getSegments, request, response });

                const controller = new VideosController();

              await templateService.apiHandler({
                methodName: 'getSegments',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsVideosController_getChapterThumbnails: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/videos/:id/chapter-thumbnails',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(VideosController)),
            ...(fetchMiddlewares<RequestHandler>(VideosController.prototype.getChapterThumbnails)),

            async function VideosController_getChapterThumbnails(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsVideosController_getChapterThumbnails, request, response });

                const controller = new VideosController();

              await templateService.apiHandler({
                methodName: 'getChapterThumbnails',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsOfflineController_getOptions: Record<string, TsoaRoute.ParameterSchema> = {
                videoId: {"in":"path","name":"videoId","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/offline/videos/:videoId/options',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(OfflineController)),
            ...(fetchMiddlewares<RequestHandler>(OfflineController.prototype.getOptions)),

            async function OfflineController_getOptions(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsOfflineController_getOptions, request, response });

                const controller = new OfflineController();

              await templateService.apiHandler({
                methodName: 'getOptions',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsOfflineController_requestVideo: Record<string, TsoaRoute.ParameterSchema> = {
                videoId: {"in":"path","name":"videoId","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"OfflineRequestDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/offline/videos/:videoId',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(OfflineController)),
            ...(fetchMiddlewares<RequestHandler>(OfflineController.prototype.requestVideo)),

            async function OfflineController_requestVideo(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsOfflineController_requestVideo, request, response });

                const controller = new OfflineController();

              await templateService.apiHandler({
                methodName: 'requestVideo',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsOfflineController_getJob: Record<string, TsoaRoute.ParameterSchema> = {
                jobId: {"in":"path","name":"jobId","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/offline/jobs/:jobId',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(OfflineController)),
            ...(fetchMiddlewares<RequestHandler>(OfflineController.prototype.getJob)),

            async function OfflineController_getJob(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsOfflineController_getJob, request, response });

                const controller = new OfflineController();

              await templateService.apiHandler({
                methodName: 'getJob',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsOfflineController_deleteJob: Record<string, TsoaRoute.ParameterSchema> = {
                jobId: {"in":"path","name":"jobId","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.delete('/api/offline/jobs/:jobId',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(OfflineController)),
            ...(fetchMiddlewares<RequestHandler>(OfflineController.prototype.deleteJob)),

            async function OfflineController_deleteJob(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsOfflineController_deleteJob, request, response });

                const controller = new OfflineController();

              await templateService.apiHandler({
                methodName: 'deleteJob',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsOfflineController_requestSong: Record<string, TsoaRoute.ParameterSchema> = {
                songId: {"in":"path","name":"songId","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/offline/songs/:songId',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(OfflineController)),
            ...(fetchMiddlewares<RequestHandler>(OfflineController.prototype.requestSong)),

            async function OfflineController_requestSong(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsOfflineController_requestSong, request, response });

                const controller = new OfflineController();

              await templateService.apiHandler({
                methodName: 'requestSong',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsOfflineController_downloadFile: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/offline/file',
            ...(fetchMiddlewares<RequestHandler>(OfflineController)),
            ...(fetchMiddlewares<RequestHandler>(OfflineController.prototype.downloadFile)),

            async function OfflineController_downloadFile(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsOfflineController_downloadFile, request, response });

                const controller = new OfflineController();

              await templateService.apiHandler({
                methodName: 'downloadFile',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsUsersController_create: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"CreateUserDTO"},
        };
        app.post('/api/users',
            authenticateMiddleware([{"userManagementAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(UsersController)),
            ...(fetchMiddlewares<RequestHandler>(UsersController.prototype.create)),

            async function UsersController_create(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsUsersController_create, request, response });

                const controller = new UsersController();

              await templateService.apiHandler({
                methodName: 'create',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsUsersController_update: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdateUserDTO"},
        };
        app.patch('/api/users/:id',
            authenticateMiddleware([{"userManagementAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(UsersController)),
            ...(fetchMiddlewares<RequestHandler>(UsersController.prototype.update)),

            async function UsersController_update(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsUsersController_update, request, response });

                const controller = new UsersController();

              await templateService.apiHandler({
                methodName: 'update',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsUsersController_delete: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.delete('/api/users/:id',
            authenticateMiddleware([{"userManagementAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(UsersController)),
            ...(fetchMiddlewares<RequestHandler>(UsersController.prototype.delete)),

            async function UsersController_delete(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsUsersController_delete, request, response });

                const controller = new UsersController();

              await templateService.apiHandler({
                methodName: 'delete',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsUsersController_revokeSessions: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.post('/api/users/:id/revoke-sessions',
            authenticateMiddleware([{"userManagementAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(UsersController)),
            ...(fetchMiddlewares<RequestHandler>(UsersController.prototype.revokeSessions)),

            async function UsersController_revokeSessions(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsUsersController_revokeSessions, request, response });

                const controller = new UsersController();

              await templateService.apiHandler({
                methodName: 'revokeSessions',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsUsersController_findAllWithAccess: Record<string, TsoaRoute.ParameterSchema> = {
        };
        app.get('/api/users',
            authenticateMiddleware([{"userManagementAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(UsersController)),
            ...(fetchMiddlewares<RequestHandler>(UsersController.prototype.findAllWithAccess)),

            async function UsersController_findAllWithAccess(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsUsersController_findAllWithAccess, request, response });

                const controller = new UsersController();

              await templateService.apiHandler({
                methodName: 'findAllWithAccess',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsUsersController_findAll: Record<string, TsoaRoute.ParameterSchema> = {
        };
        app.get('/api/users/public',
            authenticateMiddleware([{"public":[]}]),
            ...(fetchMiddlewares<RequestHandler>(UsersController)),
            ...(fetchMiddlewares<RequestHandler>(UsersController.prototype.findAll)),

            async function UsersController_findAll(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsUsersController_findAll, request, response });

                const controller = new UsersController();

              await templateService.apiHandler({
                methodName: 'findAll',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsUsersController_login: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"LoginDTO"},
        };
        app.post('/api/users/login',
            authenticateMiddleware([{"public":[]}]),
            ...(fetchMiddlewares<RequestHandler>(UsersController)),
            ...(fetchMiddlewares<RequestHandler>(UsersController.prototype.login)),

            async function UsersController_login(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsUsersController_login, request, response });

                const controller = new UsersController();

              await templateService.apiHandler({
                methodName: 'login',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsUsersController_logout: Record<string, TsoaRoute.ParameterSchema> = {
        };
        app.post('/api/users/logout',
            authenticateMiddleware([{"public":[]}]),
            ...(fetchMiddlewares<RequestHandler>(UsersController)),
            ...(fetchMiddlewares<RequestHandler>(UsersController.prototype.logout)),

            async function UsersController_logout(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsUsersController_logout, request, response });

                const controller = new UsersController();

              await templateService.apiHandler({
                methodName: 'logout',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSongsController_update: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdateSongDTO"},
        };
        app.patch('/api/songs/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SongsController)),
            ...(fetchMiddlewares<RequestHandler>(SongsController.prototype.update)),

            async function SongsController_update(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSongsController_update, request, response });

                const controller = new SongsController();

              await templateService.apiHandler({
                methodName: 'update',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSongsController_refreshMetadata: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.post('/api/songs/:id/metadata/refresh',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SongsController)),
            ...(fetchMiddlewares<RequestHandler>(SongsController.prototype.refreshMetadata)),

            async function SongsController_refreshMetadata(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSongsController_refreshMetadata, request, response });

                const controller = new SongsController();

              await templateService.apiHandler({
                methodName: 'refreshMetadata',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSongsController_reorderLiveVersions: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"ReorderLiveVersionsDTO"},
        };
        app.patch('/api/songs/:id/live-versions/order',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SongsController)),
            ...(fetchMiddlewares<RequestHandler>(SongsController.prototype.reorderLiveVersions)),

            async function SongsController_reorderLiveVersions(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSongsController_reorderLiveVersions, request, response });

                const controller = new SongsController();

              await templateService.apiHandler({
                methodName: 'reorderLiveVersions',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSongsController_delete: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.delete('/api/songs/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SongsController)),
            ...(fetchMiddlewares<RequestHandler>(SongsController.prototype.delete)),

            async function SongsController_delete(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSongsController_delete, request, response });

                const controller = new SongsController();

              await templateService.apiHandler({
                methodName: 'delete',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSongsController_getSongsLyrics: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/songs/:id/lyrics',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SongsController)),
            ...(fetchMiddlewares<RequestHandler>(SongsController.prototype.getSongsLyrics)),

            async function SongsController_getSongsLyrics(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSongsController_getSongsLyrics, request, response });

                const controller = new SongsController();

              await templateService.apiHandler({
                methodName: 'getSongsLyrics',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSongsController_getLyricFiles: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.get('/api/songs/:id/lyrics/files',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SongsController)),
            ...(fetchMiddlewares<RequestHandler>(SongsController.prototype.getLyricFiles)),

            async function SongsController_getLyricFiles(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSongsController_getLyricFiles, request, response });

                const controller = new SongsController();

              await templateService.apiHandler({
                methodName: 'getLyricFiles',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSongsController_getLyricFileContent: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                format: {"in":"query","name":"format","required":true,"ref":"LyricFileFormat"},
                role: {"in":"query","name":"role","required":true,"ref":"LyricFileRole"},
                language: {"in":"query","name":"language","dataType":"string"},
        };
        app.get('/api/songs/:id/lyrics/files/content',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SongsController)),
            ...(fetchMiddlewares<RequestHandler>(SongsController.prototype.getLyricFileContent)),

            async function SongsController_getLyricFileContent(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSongsController_getLyricFileContent, request, response });

                const controller = new SongsController();

              await templateService.apiHandler({
                methodName: 'getLyricFileContent',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSongsController_saveLyricFile: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"SaveLyricFileBodyDTO"},
        };
        app.put('/api/songs/:id/lyrics/files',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SongsController)),
            ...(fetchMiddlewares<RequestHandler>(SongsController.prototype.saveLyricFile)),

            async function SongsController_saveLyricFile(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSongsController_saveLyricFile, request, response });

                const controller = new SongsController();

              await templateService.apiHandler({
                methodName: 'saveLyricFile',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSongsController_deleteLyricFileOfSong: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                format: {"in":"query","name":"format","required":true,"ref":"LyricFileFormat"},
                role: {"in":"query","name":"role","required":true,"ref":"LyricFileRole"},
                language: {"in":"query","name":"language","dataType":"string"},
        };
        app.delete('/api/songs/:id/lyrics/files',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SongsController)),
            ...(fetchMiddlewares<RequestHandler>(SongsController.prototype.deleteLyricFileOfSong)),

            async function SongsController_deleteLyricFileOfSong(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSongsController_deleteLyricFileOfSong, request, response });

                const controller = new SongsController();

              await templateService.apiHandler({
                methodName: 'deleteLyricFileOfSong',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSongsController_getSongUrl: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"SongUrlDTO"},
                isWeb: {"in":"query","name":"isWeb","dataType":"string"},
                isDesktop: {"in":"query","name":"isDesktop","dataType":"string"},
                isMobile: {"in":"query","name":"isMobile","dataType":"string"},
                req: {"in":"request","name":"req","dataType":"object"},
        };
        app.post('/api/songs/stream-url',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SongsController)),
            ...(fetchMiddlewares<RequestHandler>(SongsController.prototype.getSongUrl)),

            async function SongsController_getSongUrl(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSongsController_getSongUrl, request, response });

                const controller = new SongsController();

              await templateService.apiHandler({
                methodName: 'getSongUrl',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSongsController_streamAudio: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
                isWeb: {"in":"query","name":"isWeb","dataType":"string"},
        };
        app.get('/api/songs/stream',
            ...(fetchMiddlewares<RequestHandler>(SongsController)),
            ...(fetchMiddlewares<RequestHandler>(SongsController.prototype.streamAudio)),

            async function SongsController_streamAudio(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSongsController_streamAudio, request, response });

                const controller = new SongsController();

              await templateService.apiHandler({
                methodName: 'streamAudio',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSearchController_searchDownloadableMedia: Record<string, TsoaRoute.ParameterSchema> = {
                query: {"in":"query","name":"query","required":true,"dataType":"string"},
        };
        app.get('/api/search/media',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SearchController)),
            ...(fetchMiddlewares<RequestHandler>(SearchController.prototype.searchDownloadableMedia)),

            async function SearchController_searchDownloadableMedia(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSearchController_searchDownloadableMedia, request, response });

                const controller = new SearchController();

              await templateService.apiHandler({
                methodName: 'searchDownloadableMedia',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSearchController_searchLibraryContent: Record<string, TsoaRoute.ParameterSchema> = {
                query: {"in":"query","name":"query","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
                limit: {"in":"query","name":"limit","dataType":"double"},
        };
        app.get('/api/search/library',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SearchController)),
            ...(fetchMiddlewares<RequestHandler>(SearchController.prototype.searchLibraryContent)),

            async function SearchController_searchLibraryContent(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSearchController_searchLibraryContent, request, response });

                const controller = new SearchController();

              await templateService.apiHandler({
                methodName: 'searchLibraryContent',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMediaController_getDetails: Record<string, TsoaRoute.ParameterSchema> = {
                type: {"in":"path","name":"type","required":true,"dataType":"string"},
                id: {"in":"query","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/media/details/:type',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MediaController)),
            ...(fetchMiddlewares<RequestHandler>(MediaController.prototype.getDetails)),

            async function MediaController_getDetails(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMediaController_getDetails, request, response });

                const controller = new MediaController();

              await templateService.apiHandler({
                methodName: 'getDetails',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMediaController_getMediaBackground: Record<string, TsoaRoute.ParameterSchema> = {
                itemType: {"in":"path","name":"itemType","required":true,"dataType":"string"},
                mediaType: {"in":"path","name":"mediaType","required":true,"dataType":"string"},
                id: {"in":"query","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/media/:itemType/:mediaType',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MediaController)),
            ...(fetchMiddlewares<RequestHandler>(MediaController.prototype.getMediaBackground)),

            async function MediaController_getMediaBackground(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMediaController_getMediaBackground, request, response });

                const controller = new MediaController();

              await templateService.apiHandler({
                methodName: 'getMediaBackground',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsHealthController_health: Record<string, TsoaRoute.ParameterSchema> = {
        };
        app.get('/api/health',
            authenticateMiddleware([{"managementAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(HealthController)),
            ...(fetchMiddlewares<RequestHandler>(HealthController.prototype.health)),

            async function HealthController_health(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsHealthController_health, request, response });

                const controller = new HealthController();

              await templateService.apiHandler({
                methodName: 'health',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsFilesController_getDrives: Record<string, TsoaRoute.ParameterSchema> = {
        };
        app.get('/api/files/drives',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(FilesController)),
            ...(fetchMiddlewares<RequestHandler>(FilesController.prototype.getDrives)),

            async function FilesController_getDrives(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsFilesController_getDrives, request, response });

                const controller = new FilesController();

              await templateService.apiHandler({
                methodName: 'getDrives',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsFilesController_getFolderContents: Record<string, TsoaRoute.ParameterSchema> = {
                path: {"in":"query","name":"path","required":true,"dataType":"string"},
        };
        app.get('/api/files/folder',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(FilesController)),
            ...(fetchMiddlewares<RequestHandler>(FilesController.prototype.getFolderContents)),

            async function FilesController_getFolderContents(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsFilesController_getFolderContents, request, response });

                const controller = new FilesController();

              await templateService.apiHandler({
                methodName: 'getFolderContents',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsDownloadController_downloadVideo: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"DownloadVideoDTO"},
        };
        app.post('/api/downloads/video',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(DownloadController)),
            ...(fetchMiddlewares<RequestHandler>(DownloadController.prototype.downloadVideo)),

            async function DownloadController_downloadVideo(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsDownloadController_downloadVideo, request, response });

                const controller = new DownloadController();

              await templateService.apiHandler({
                methodName: 'downloadVideo',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsDownloadController_downloadMusic: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"DownloadMusicDTO"},
        };
        app.post('/api/downloads/music',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(DownloadController)),
            ...(fetchMiddlewares<RequestHandler>(DownloadController.prototype.downloadMusic)),

            async function DownloadController_downloadMusic(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsDownloadController_downloadMusic, request, response });

                const controller = new DownloadController();

              await templateService.apiHandler({
                methodName: 'downloadMusic',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsDownloadController_downloadImage: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"DownloadImageDTO"},
        };
        app.post('/api/downloads/image',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(DownloadController)),
            ...(fetchMiddlewares<RequestHandler>(DownloadController.prototype.downloadImage)),

            async function DownloadController_downloadImage(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsDownloadController_downloadImage, request, response });

                const controller = new DownloadController();

              await templateService.apiHandler({
                methodName: 'downloadImage',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsArtworkController_getImages: Record<string, TsoaRoute.ParameterSchema> = {
                owner: {"in":"path","name":"owner","required":true,"dataType":"string"},
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                kind: {"in":"query","name":"kind","dataType":"string"},
        };
        app.get('/api/artwork/:owner/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ArtworkController)),
            ...(fetchMiddlewares<RequestHandler>(ArtworkController.prototype.getImages)),

            async function ArtworkController_getImages(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsArtworkController_getImages, request, response });

                const controller = new ArtworkController();

              await templateService.apiHandler({
                methodName: 'getImages',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsArtworkController_upload: Record<string, TsoaRoute.ParameterSchema> = {
                owner: {"in":"path","name":"owner","required":true,"dataType":"string"},
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                field: {"in":"formData","name":"field","required":true,"dataType":"string"},
                image: {"in":"formData","name":"image","required":true,"dataType":"file"},
                kind: {"in":"formData","name":"kind","dataType":"string"},
        };
        app.post('/api/artwork/:owner/:id/upload',
            authenticateMiddleware([{"adminAuth":[]}]),
            upload.fields([
                {
                    name: "image",
                    maxCount: 1
                }
            ]),
            ...(fetchMiddlewares<RequestHandler>(ArtworkController)),
            ...(fetchMiddlewares<RequestHandler>(ArtworkController.prototype.upload)),

            async function ArtworkController_upload(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsArtworkController_upload, request, response });

                const controller = new ArtworkController();

              await templateService.apiHandler({
                methodName: 'upload',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsArtworkController_download: Record<string, TsoaRoute.ParameterSchema> = {
                owner: {"in":"path","name":"owner","required":true,"dataType":"string"},
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                field: {"in":"path","name":"field","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"ArtworkAddressDTO"},
        };
        app.post('/api/artwork/:owner/:id/:field',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ArtworkController)),
            ...(fetchMiddlewares<RequestHandler>(ArtworkController.prototype.download)),

            async function ArtworkController_download(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsArtworkController_download, request, response });

                const controller = new ArtworkController();

              await templateService.apiHandler({
                methodName: 'download',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsAPIKeyController_configureApiKey: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"APIKeyDTO"},
        };
        app.post('/api/configuration/api-key',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(APIKeyController)),
            ...(fetchMiddlewares<RequestHandler>(APIKeyController.prototype.configureApiKey)),

            async function APIKeyController_configureApiKey(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsAPIKeyController_configureApiKey, request, response });

                const controller = new APIKeyController();

              await templateService.apiHandler({
                methodName: 'configureApiKey',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsAlbumsController_get: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/albums/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController)),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController.prototype.get)),

            async function AlbumsController_get(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsAlbumsController_get, request, response });

                const controller = new AlbumsController();

              await templateService.apiHandler({
                methodName: 'get',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsAlbumsController_getMusicVideos: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/albums/:id/music-videos',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController)),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController.prototype.getMusicVideos)),

            async function AlbumsController_getMusicVideos(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsAlbumsController_getMusicVideos, request, response });

                const controller = new AlbumsController();

              await templateService.apiHandler({
                methodName: 'getMusicVideos',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsAlbumsController_getLyricsTimings: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/albums/:id/lyrics-timings',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController)),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController.prototype.getLyricsTimings)),

            async function AlbumsController_getLyricsTimings(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsAlbumsController_getLyricsTimings, request, response });

                const controller = new AlbumsController();

              await templateService.apiHandler({
                methodName: 'getLyricsTimings',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsAlbumsController_getLiveVersions: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/albums/:id/live-versions',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController)),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController.prototype.getLiveVersions)),

            async function AlbumsController_getLiveVersions(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsAlbumsController_getLiveVersions, request, response });

                const controller = new AlbumsController();

              await templateService.apiHandler({
                methodName: 'getLiveVersions',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsAlbumsController_getMusicExtraPlaybackInfo: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                path: {"in":"query","name":"path","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/albums/:id/music-extras/playback-info',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController)),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController.prototype.getMusicExtraPlaybackInfo)),

            async function AlbumsController_getMusicExtraPlaybackInfo(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsAlbumsController_getMusicExtraPlaybackInfo, request, response });

                const controller = new AlbumsController();

              await templateService.apiHandler({
                methodName: 'getMusicExtraPlaybackInfo',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsAlbumsController_enrich: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/albums/:id/metadata',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController)),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController.prototype.enrich)),

            async function AlbumsController_enrich(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsAlbumsController_enrich, request, response });

                const controller = new AlbumsController();

              await templateService.apiHandler({
                methodName: 'enrich',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsAlbumsController_refreshMetadata: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.post('/api/albums/:id/metadata/refresh',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController)),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController.prototype.refreshMetadata)),

            async function AlbumsController_refreshMetadata(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsAlbumsController_refreshMetadata, request, response });

                const controller = new AlbumsController();

              await templateService.apiHandler({
                methodName: 'refreshMetadata',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsAlbumsController_update: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdateAlbumDTO"},
        };
        app.patch('/api/albums/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController)),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController.prototype.update)),

            async function AlbumsController_update(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsAlbumsController_update, request, response });

                const controller = new AlbumsController();

              await templateService.apiHandler({
                methodName: 'update',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsAlbumsController_delete: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.delete('/api/albums/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController)),
            ...(fetchMiddlewares<RequestHandler>(AlbumsController.prototype.delete)),

            async function AlbumsController_delete(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsAlbumsController_delete, request, response });

                const controller = new AlbumsController();

              await templateService.apiHandler({
                methodName: 'delete',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsArtistsController_getById: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.get('/api/artists/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ArtistsController)),
            ...(fetchMiddlewares<RequestHandler>(ArtistsController.prototype.getById)),

            async function ArtistsController_getById(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsArtistsController_getById, request, response });

                const controller = new ArtistsController();

              await templateService.apiHandler({
                methodName: 'getById',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsArtistsController_update: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdateArtistDTO"},
        };
        app.patch('/api/artists/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ArtistsController)),
            ...(fetchMiddlewares<RequestHandler>(ArtistsController.prototype.update)),

            async function ArtistsController_update(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsArtistsController_update, request, response });

                const controller = new ArtistsController();

              await templateService.apiHandler({
                methodName: 'update',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_getAll: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/collections',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.getAll)),

            async function CollectionsController_getAll(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_getAll, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'getAll',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_create: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"CreateCollectionWithItemDTO"},
        };
        app.post('/api/collections',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.create)),

            async function CollectionsController_create(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_create, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'create',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_enrichAlbums: Record<string, TsoaRoute.ParameterSchema> = {
                collectionId: {"in":"path","name":"collectionId","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/collections/:collectionId/albums/metadata',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.enrichAlbums)),

            async function CollectionsController_enrichAlbums(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_enrichAlbums, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'enrichAlbums',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_getMusicExtras: Record<string, TsoaRoute.ParameterSchema> = {
                collectionId: {"in":"path","name":"collectionId","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/collections/:collectionId/music-extras',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.getMusicExtras)),

            async function CollectionsController_getMusicExtras(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_getMusicExtras, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'getMusicExtras',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_getMusicExtraPlaybackInfo: Record<string, TsoaRoute.ParameterSchema> = {
                collectionId: {"in":"path","name":"collectionId","required":true,"dataType":"string"},
                path: {"in":"query","name":"path","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/collections/:collectionId/music-extras/playback-info',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.getMusicExtraPlaybackInfo)),

            async function CollectionsController_getMusicExtraPlaybackInfo(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_getMusicExtraPlaybackInfo, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'getMusicExtraPlaybackInfo',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_getCollectionContent: Record<string, TsoaRoute.ParameterSchema> = {
                collectionId: {"in":"path","name":"collectionId","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/collections/:collectionId/content',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.getCollectionContent)),

            async function CollectionsController_getCollectionContent(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_getCollectionContent, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'getCollectionContent',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_addMovie: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                movieId: {"in":"path","name":"movieId","required":true,"dataType":"string"},
        };
        app.post('/api/collections/:id/movies/:movieId',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.addMovie)),

            async function CollectionsController_addMovie(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_addMovie, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'addMovie',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_addSeries: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                seriesId: {"in":"path","name":"seriesId","required":true,"dataType":"string"},
        };
        app.post('/api/collections/:id/series/:seriesId',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.addSeries)),

            async function CollectionsController_addSeries(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_addSeries, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'addSeries',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_addAlbum: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                albumId: {"in":"path","name":"albumId","required":true,"dataType":"string"},
        };
        app.post('/api/collections/:id/albums/:albumId',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.addAlbum)),

            async function CollectionsController_addAlbum(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_addAlbum, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'addAlbum',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_removeMovie: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                movieId: {"in":"path","name":"movieId","required":true,"dataType":"string"},
        };
        app.delete('/api/collections/:id/movies/:movieId',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.removeMovie)),

            async function CollectionsController_removeMovie(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_removeMovie, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'removeMovie',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_removeSeries: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                seriesId: {"in":"path","name":"seriesId","required":true,"dataType":"string"},
        };
        app.delete('/api/collections/:id/series/:seriesId',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.removeSeries)),

            async function CollectionsController_removeSeries(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_removeSeries, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'removeSeries',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_removeAlbum: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                albumId: {"in":"path","name":"albumId","required":true,"dataType":"string"},
        };
        app.delete('/api/collections/:id/albums/:albumId',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.removeAlbum)),

            async function CollectionsController_removeAlbum(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_removeAlbum, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'removeAlbum',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_reorderContent: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"ReorderContentDTO"},
        };
        app.post('/api/collections/:id/items/order',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.reorderContent)),

            async function CollectionsController_reorderContent(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_reorderContent, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'reorderContent',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_get: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/collections/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.get)),

            async function CollectionsController_get(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_get, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'get',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_update: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdateCollectionDTO"},
                kind: {"in":"query","name":"kind","dataType":"union","subSchemas":[{"dataType":"enum","enums":["video"]},{"dataType":"enum","enums":["music"]}]},
        };
        app.patch('/api/collections/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.update)),

            async function CollectionsController_update(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_update, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'update',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCollectionsController_delete: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.delete('/api/collections/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController)),
            ...(fetchMiddlewares<RequestHandler>(CollectionsController.prototype.delete)),

            async function CollectionsController_delete(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCollectionsController_delete, request, response });

                const controller = new CollectionsController();

              await templateService.apiHandler({
                methodName: 'delete',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsEpisodesController_get: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/episodes/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(EpisodesController)),
            ...(fetchMiddlewares<RequestHandler>(EpisodesController.prototype.get)),

            async function EpisodesController_get(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsEpisodesController_get, request, response });

                const controller = new EpisodesController();

              await templateService.apiHandler({
                methodName: 'get',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsEpisodesController_update: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdateEpisodeDTO"},
        };
        app.patch('/api/episodes/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(EpisodesController)),
            ...(fetchMiddlewares<RequestHandler>(EpisodesController.prototype.update)),

            async function EpisodesController_update(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsEpisodesController_update, request, response });

                const controller = new EpisodesController();

              await templateService.apiHandler({
                methodName: 'update',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsEpisodesController_delete: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.delete('/api/episodes/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(EpisodesController)),
            ...(fetchMiddlewares<RequestHandler>(EpisodesController.prototype.delete)),

            async function EpisodesController_delete(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsEpisodesController_delete, request, response });

                const controller = new EpisodesController();

              await templateService.apiHandler({
                methodName: 'delete',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsEpisodesController_setWatchState: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"SetEpisodeWatchStateDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/episodes/:id/watch-state',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(EpisodesController)),
            ...(fetchMiddlewares<RequestHandler>(EpisodesController.prototype.setWatchState)),

            async function EpisodesController_setWatchState(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsEpisodesController_setWatchState, request, response });

                const controller = new EpisodesController();

              await templateService.apiHandler({
                methodName: 'setWatchState',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsImagesController_uploadImage: Record<string, TsoaRoute.ParameterSchema> = {
                destPath: {"in":"formData","name":"destPath","required":true,"dataType":"string"},
                image: {"in":"formData","name":"image","required":true,"dataType":"file"},
        };
        app.post('/api/images',
            authenticateMiddleware([{"adminAuth":[]}]),
            upload.fields([
                {
                    name: "image",
                    maxCount: 1
                }
            ]),
            ...(fetchMiddlewares<RequestHandler>(ImagesController)),
            ...(fetchMiddlewares<RequestHandler>(ImagesController.prototype.uploadImage)),

            async function ImagesController_uploadImage(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsImagesController_uploadImage, request, response });

                const controller = new ImagesController();

              await templateService.apiHandler({
                methodName: 'uploadImage',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsImagesController_getDirectoryListing: Record<string, TsoaRoute.ParameterSchema> = {
                path: {"in":"query","name":"path","required":true,"dataType":"string"},
        };
        app.get('/api/images',
            authenticateMiddleware([{"cookieAuthFast":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ImagesController)),
            ...(fetchMiddlewares<RequestHandler>(ImagesController.prototype.getDirectoryListing)),

            async function ImagesController_getDirectoryListing(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsImagesController_getDirectoryListing, request, response });

                const controller = new ImagesController();

              await templateService.apiHandler({
                methodName: 'getDirectoryListing',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsImagesController_getLocalImage: Record<string, TsoaRoute.ParameterSchema> = {
                path: {"in":"query","name":"path","required":true,"dataType":"string"},
                width: {"in":"query","name":"width","dataType":"double"},
                height: {"in":"query","name":"height","dataType":"double"},
                req: {"in":"request","name":"req","dataType":"object"},
        };
        app.get('/api/images/local',
            authenticateMiddleware([{"cookieAuthFast":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ImagesController)),
            ...(fetchMiddlewares<RequestHandler>(ImagesController.prototype.getLocalImage)),

            async function ImagesController_getLocalImage(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsImagesController_getLocalImage, request, response });

                const controller = new ImagesController();

              await templateService.apiHandler({
                methodName: 'getLocalImage',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsImagesController_getRemoteImage: Record<string, TsoaRoute.ParameterSchema> = {
                url: {"in":"query","name":"url","required":true,"dataType":"string"},
                width: {"in":"query","name":"width","dataType":"double"},
                height: {"in":"query","name":"height","dataType":"double"},
                req: {"in":"request","name":"req","dataType":"object"},
        };
        app.get('/api/images/compressed',
            authenticateMiddleware([{"cookieAuthFast":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ImagesController)),
            ...(fetchMiddlewares<RequestHandler>(ImagesController.prototype.getRemoteImage)),

            async function ImagesController_getRemoteImage(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsImagesController_getRemoteImage, request, response });

                const controller = new ImagesController();

              await templateService.apiHandler({
                methodName: 'getRemoteImage',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsImagesController_getImageColorPalette: Record<string, TsoaRoute.ParameterSchema> = {
                url: {"in":"query","name":"url","dataType":"string"},
                localPath: {"in":"query","name":"localPath","dataType":"string"},
                minLight: {"in":"query","name":"minLight","dataType":"double"},
                maxLight: {"in":"query","name":"maxLight","dataType":"double"},
                sat: {"in":"query","name":"sat","dataType":"double"},
        };
        app.get('/api/images/colors',
            authenticateMiddleware([{"cookieAuthFast":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ImagesController)),
            ...(fetchMiddlewares<RequestHandler>(ImagesController.prototype.getImageColorPalette)),

            async function ImagesController_getImageColorPalette(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsImagesController_getImageColorPalette, request, response });

                const controller = new ImagesController();

              await templateService.apiHandler({
                methodName: 'getImageColorPalette',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsImagesController_createTransparentImage: Record<string, TsoaRoute.ParameterSchema> = {
                width: {"in":"query","name":"width","required":true,"dataType":"double"},
                height: {"in":"query","name":"height","required":true,"dataType":"double"},
                url: {"in":"query","name":"url","dataType":"string"},
                localPath: {"in":"query","name":"localPath","dataType":"string"},
        };
        app.get('/api/images/effects/transparent',
            authenticateMiddleware([{"cookieAuthFast":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ImagesController)),
            ...(fetchMiddlewares<RequestHandler>(ImagesController.prototype.createTransparentImage)),

            async function ImagesController_createTransparentImage(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsImagesController_createTransparentImage, request, response });

                const controller = new ImagesController();

              await templateService.apiHandler({
                methodName: 'createTransparentImage',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsImagesController_getAnimatedArtwork: Record<string, TsoaRoute.ParameterSchema> = {
                localPath: {"in":"query","name":"localPath","required":true,"dataType":"string"},
                variant: {"in":"query","name":"variant","dataType":"union","subSchemas":[{"dataType":"enum","enums":["square"]},{"dataType":"enum","enums":["tall"]}]},
                req: {"in":"request","name":"req","dataType":"object"},
        };
        app.get('/api/images/animated-artwork',
            authenticateMiddleware([{"cookieAuthFast":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ImagesController)),
            ...(fetchMiddlewares<RequestHandler>(ImagesController.prototype.getAnimatedArtwork)),

            async function ImagesController_getAnimatedArtwork(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsImagesController_getAnimatedArtwork, request, response });

                const controller = new ImagesController();

              await templateService.apiHandler({
                methodName: 'getAnimatedArtwork',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsLibrariesController_getAll: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/libraries',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController)),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController.prototype.getAll)),

            async function LibrariesController_getAll(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsLibrariesController_getAll, request, response });

                const controller = new LibrariesController();

              await templateService.apiHandler({
                methodName: 'getAll',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsLibrariesController_getScanActivity: Record<string, TsoaRoute.ParameterSchema> = {
        };
        app.get('/api/libraries/scan-activity',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController)),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController.prototype.getScanActivity)),

            async function LibrariesController_getScanActivity(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsLibrariesController_getScanActivity, request, response });

                const controller = new LibrariesController();

              await templateService.apiHandler({
                methodName: 'getScanActivity',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsLibrariesController_getById: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/libraries/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController)),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController.prototype.getById)),

            async function LibrariesController_getById(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsLibrariesController_getById, request, response });

                const controller = new LibrariesController();

              await templateService.apiHandler({
                methodName: 'getById',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsLibrariesController_getContent: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
                watched: {"in":"query","name":"watched","dataType":"boolean"},
        };
        app.get('/api/libraries/:id/content',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController)),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController.prototype.getContent)),

            async function LibrariesController_getContent(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsLibrariesController_getContent, request, response });

                const controller = new LibrariesController();

              await templateService.apiHandler({
                methodName: 'getContent',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsLibrariesController_startScan: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.post('/api/libraries/:id/scan',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController)),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController.prototype.startScan)),

            async function LibrariesController_startScan(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsLibrariesController_startScan, request, response });

                const controller = new LibrariesController();

              await templateService.apiHandler({
                methodName: 'startScan',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsLibrariesController_create: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"CreateLibraryDTO"},
        };
        app.post('/api/libraries',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController)),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController.prototype.create)),

            async function LibrariesController_create(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsLibrariesController_create, request, response });

                const controller = new LibrariesController();

              await templateService.apiHandler({
                methodName: 'create',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsLibrariesController_reorder: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"ReorderLibrariesDTO"},
        };
        app.patch('/api/libraries/order',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController)),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController.prototype.reorder)),

            async function LibrariesController_reorder(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsLibrariesController_reorder, request, response });

                const controller = new LibrariesController();

              await templateService.apiHandler({
                methodName: 'reorder',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsLibrariesController_update: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdateLibraryDTO"},
        };
        app.patch('/api/libraries/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController)),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController.prototype.update)),

            async function LibrariesController_update(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsLibrariesController_update, request, response });

                const controller = new LibrariesController();

              await templateService.apiHandler({
                methodName: 'update',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsLibrariesController_delete: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.delete('/api/libraries/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController)),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController.prototype.delete)),

            async function LibrariesController_delete(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsLibrariesController_delete, request, response });

                const controller = new LibrariesController();

              await templateService.apiHandler({
                methodName: 'delete',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsLibrariesController_reorderItems: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"ReorderItemsDTO"},
        };
        app.patch('/api/libraries/:id/order',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController)),
            ...(fetchMiddlewares<RequestHandler>(LibrariesController.prototype.reorderItems)),

            async function LibrariesController_reorderItems(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsLibrariesController_reorderItems, request, response });

                const controller = new LibrariesController();

              await templateService.apiHandler({
                methodName: 'reorderItems',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMoviesController_refreshMovieMetadata: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.post('/api/movies/:id/metadata',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MoviesController)),
            ...(fetchMiddlewares<RequestHandler>(MoviesController.prototype.refreshMovieMetadata)),

            async function MoviesController_refreshMovieMetadata(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMoviesController_refreshMovieMetadata, request, response });

                const controller = new MoviesController();

              await templateService.apiHandler({
                methodName: 'refreshMovieMetadata',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMoviesController_changeIdentification: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"ChangeIdentificationDTO"},
        };
        app.post('/api/movies/:id/identification',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MoviesController)),
            ...(fetchMiddlewares<RequestHandler>(MoviesController.prototype.changeIdentification)),

            async function MoviesController_changeIdentification(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMoviesController_changeIdentification, request, response });

                const controller = new MoviesController();

              await templateService.apiHandler({
                methodName: 'changeIdentification',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMoviesController_update: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdateMovieDTO"},
        };
        app.patch('/api/movies/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MoviesController)),
            ...(fetchMiddlewares<RequestHandler>(MoviesController.prototype.update)),

            async function MoviesController_update(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMoviesController_update, request, response });

                const controller = new MoviesController();

              await templateService.apiHandler({
                methodName: 'update',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMoviesController_delete: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.delete('/api/movies/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MoviesController)),
            ...(fetchMiddlewares<RequestHandler>(MoviesController.prototype.delete)),

            async function MoviesController_delete(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMoviesController_delete, request, response });

                const controller = new MoviesController();

              await templateService.apiHandler({
                methodName: 'delete',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMoviesController_setWatchState: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"SetMovieWatchStateDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/movies/:id/watch-state',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MoviesController)),
            ...(fetchMiddlewares<RequestHandler>(MoviesController.prototype.setWatchState)),

            async function MoviesController_setWatchState(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMoviesController_setWatchState, request, response });

                const controller = new MoviesController();

              await templateService.apiHandler({
                methodName: 'setWatchState',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMoviesController_searchMovies: Record<string, TsoaRoute.ParameterSchema> = {
                name: {"in":"query","name":"name","required":true,"dataType":"string"},
                year: {"in":"query","name":"year","dataType":"string"},
                language: {"in":"query","name":"language","dataType":"string"},
        };
        app.get('/api/movies/search',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MoviesController)),
            ...(fetchMiddlewares<RequestHandler>(MoviesController.prototype.searchMovies)),

            async function MoviesController_searchMovies(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMoviesController_searchMovies, request, response });

                const controller = new MoviesController();

              await templateService.apiHandler({
                methodName: 'searchMovies',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMoviesController_getImdbScore: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"query","name":"id","required":true,"dataType":"string"},
        };
        app.get('/api/movies/imdb-score',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MoviesController)),
            ...(fetchMiddlewares<RequestHandler>(MoviesController.prototype.getImdbScore)),

            async function MoviesController_getImdbScore(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMoviesController_getImdbScore, request, response });

                const controller = new MoviesController();

              await templateService.apiHandler({
                methodName: 'getImdbScore',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMoviesController_get: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/movies/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MoviesController)),
            ...(fetchMiddlewares<RequestHandler>(MoviesController.prototype.get)),

            async function MoviesController_get(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMoviesController_get, request, response });

                const controller = new MoviesController();

              await templateService.apiHandler({
                methodName: 'get',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMoviesController_getRemainingVideos: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/movies/:id/remaining-videos',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MoviesController)),
            ...(fetchMiddlewares<RequestHandler>(MoviesController.prototype.getRemainingVideos)),

            async function MoviesController_getRemainingVideos(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMoviesController_getRemainingVideos, request, response });

                const controller = new MoviesController();

              await templateService.apiHandler({
                methodName: 'getRemainingVideos',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_getAll: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/playlists',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.getAll)),

            async function PlayListController_getAll(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_getAll, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'getAll',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_reorderPlayLists: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"ReorderPlayListsDTO"},
        };
        app.put('/api/playlists/order',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.reorderPlayLists)),

            async function PlayListController_reorderPlayLists(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_reorderPlayLists, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'reorderPlayLists',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_getById: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/playlists/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.getById)),

            async function PlayListController_getById(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_getById, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'getById',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_getMusicExtras: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/playlists/:id/music-extras',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.getMusicExtras)),

            async function PlayListController_getMusicExtras(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_getMusicExtras, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'getMusicExtras',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_getMusicVideos: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/playlists/:id/music-videos',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.getMusicVideos)),

            async function PlayListController_getMusicVideos(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_getMusicVideos, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'getMusicVideos',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_getLyricsTimings: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/playlists/:id/lyrics-timings',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.getLyricsTimings)),

            async function PlayListController_getLyricsTimings(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_getLyricsTimings, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'getLyricsTimings',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_getLiveVersions: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/playlists/:id/live-versions',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.getLiveVersions)),

            async function PlayListController_getLiveVersions(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_getLiveVersions, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'getLiveVersions',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_getMusicExtraPlaybackInfo: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                path: {"in":"query","name":"path","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/playlists/:id/music-extras/playback-info',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.getMusicExtraPlaybackInfo)),

            async function PlayListController_getMusicExtraPlaybackInfo(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_getMusicExtraPlaybackInfo, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'getMusicExtraPlaybackInfo',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_create: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"CreatePlayListDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/playlists',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.create)),

            async function PlayListController_create(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_create, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'create',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_refreshMetadata: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.post('/api/playlists/:id/metadata/refresh',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.refreshMetadata)),

            async function PlayListController_refreshMetadata(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_refreshMetadata, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'refreshMetadata',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_update: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdatePlayListDTO"},
        };
        app.patch('/api/playlists/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.update)),

            async function PlayListController_update(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_update, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'update',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_delete: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.delete('/api/playlists/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.delete)),

            async function PlayListController_delete(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_delete, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'delete',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_addSong: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"AddSongToPlaylistDTO"},
        };
        app.post('/api/playlists/:id/songs',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.addSong)),

            async function PlayListController_addSong(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_addSong, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'addSong',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_reorderSongs: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"ReorderPlayListSongsDTO"},
        };
        app.patch('/api/playlists/:id/order',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.reorderSongs)),

            async function PlayListController_reorderSongs(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_reorderSongs, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'reorderSongs',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsPlayListController_removeSong: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                songId: {"in":"path","name":"songId","required":true,"dataType":"string"},
        };
        app.delete('/api/playlists/:id/songs/:songId',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(PlayListController)),
            ...(fetchMiddlewares<RequestHandler>(PlayListController.prototype.removeSong)),

            async function PlayListController_removeSong(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsPlayListController_removeSong, request, response });

                const controller = new PlayListController();

              await templateService.apiHandler({
                methodName: 'removeSong',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSeasonsController_get: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
                include: {"in":"query","name":"include","ref":"IncludeType"},
        };
        app.get('/api/seasons/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SeasonsController)),
            ...(fetchMiddlewares<RequestHandler>(SeasonsController.prototype.get)),

            async function SeasonsController_get(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSeasonsController_get, request, response });

                const controller = new SeasonsController();

              await templateService.apiHandler({
                methodName: 'get',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSeasonsController_update: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdateSeasonDTO"},
        };
        app.patch('/api/seasons/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SeasonsController)),
            ...(fetchMiddlewares<RequestHandler>(SeasonsController.prototype.update)),

            async function SeasonsController_update(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSeasonsController_update, request, response });

                const controller = new SeasonsController();

              await templateService.apiHandler({
                methodName: 'update',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSeasonsController_delete: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.delete('/api/seasons/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SeasonsController)),
            ...(fetchMiddlewares<RequestHandler>(SeasonsController.prototype.delete)),

            async function SeasonsController_delete(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSeasonsController_delete, request, response });

                const controller = new SeasonsController();

              await templateService.apiHandler({
                methodName: 'delete',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSeasonsController_setWatchState: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"SetSeasonWatchStateDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/seasons/:id/watch-state',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SeasonsController)),
            ...(fetchMiddlewares<RequestHandler>(SeasonsController.prototype.setWatchState)),

            async function SeasonsController_setWatchState(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSeasonsController_setWatchState, request, response });

                const controller = new SeasonsController();

              await templateService.apiHandler({
                methodName: 'setWatchState',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSeriesController_refreshMetadata: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"RefreshMetadataDTO"},
        };
        app.post('/api/series/metadata',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SeriesController)),
            ...(fetchMiddlewares<RequestHandler>(SeriesController.prototype.refreshMetadata)),

            async function SeriesController_refreshMetadata(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSeriesController_refreshMetadata, request, response });

                const controller = new SeriesController();

              await templateService.apiHandler({
                methodName: 'refreshMetadata',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSeriesController_updateShowId: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"UpdateShowIdDTO"},
        };
        app.post('/api/series/tmdb-id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SeriesController)),
            ...(fetchMiddlewares<RequestHandler>(SeriesController.prototype.updateShowId)),

            async function SeriesController_updateShowId(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSeriesController_updateShowId, request, response });

                const controller = new SeriesController();

              await templateService.apiHandler({
                methodName: 'updateShowId',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSeriesController_updateEpisodeGroup: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdateEpisodeGroupDTO"},
        };
        app.post('/api/series/:id/episode-group',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SeriesController)),
            ...(fetchMiddlewares<RequestHandler>(SeriesController.prototype.updateEpisodeGroup)),

            async function SeriesController_updateEpisodeGroup(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSeriesController_updateEpisodeGroup, request, response });

                const controller = new SeriesController();

              await templateService.apiHandler({
                methodName: 'updateEpisodeGroup',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSeriesController_update: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdateSeriesDTO"},
        };
        app.patch('/api/series/show/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SeriesController)),
            ...(fetchMiddlewares<RequestHandler>(SeriesController.prototype.update)),

            async function SeriesController_update(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSeriesController_update, request, response });

                const controller = new SeriesController();

              await templateService.apiHandler({
                methodName: 'update',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSeriesController_delete: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.delete('/api/series/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SeriesController)),
            ...(fetchMiddlewares<RequestHandler>(SeriesController.prototype.delete)),

            async function SeriesController_delete(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSeriesController_delete, request, response });

                const controller = new SeriesController();

              await templateService.apiHandler({
                methodName: 'delete',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSeriesController_setWatchState: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"SetSeriesWatchStateDTO"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/series/:id/watch-state',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SeriesController)),
            ...(fetchMiddlewares<RequestHandler>(SeriesController.prototype.setWatchState)),

            async function SeriesController_setWatchState(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSeriesController_setWatchState, request, response });

                const controller = new SeriesController();

              await templateService.apiHandler({
                methodName: 'setWatchState',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSeriesController_searchSeries: Record<string, TsoaRoute.ParameterSchema> = {
                name: {"in":"query","name":"name","required":true,"dataType":"string"},
                year: {"in":"query","name":"year","dataType":"string"},
                language: {"in":"query","name":"language","dataType":"string"},
        };
        app.get('/api/series/search',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SeriesController)),
            ...(fetchMiddlewares<RequestHandler>(SeriesController.prototype.searchSeries)),

            async function SeriesController_searchSeries(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSeriesController_searchSeries, request, response });

                const controller = new SeriesController();

              await templateService.apiHandler({
                methodName: 'searchSeries',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSeriesController_searchEpisodeGroups: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"query","name":"id","required":true,"dataType":"string"},
        };
        app.get('/api/series/episode-groups/search',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SeriesController)),
            ...(fetchMiddlewares<RequestHandler>(SeriesController.prototype.searchEpisodeGroups)),

            async function SeriesController_searchEpisodeGroups(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSeriesController_searchEpisodeGroups, request, response });

                const controller = new SeriesController();

              await templateService.apiHandler({
                methodName: 'searchEpisodeGroups',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSeriesController_get: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
                include: {"in":"query","name":"include","ref":"IncludeType"},
        };
        app.get('/api/series/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SeriesController)),
            ...(fetchMiddlewares<RequestHandler>(SeriesController.prototype.get)),

            async function SeriesController_get(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSeriesController_get, request, response });

                const controller = new SeriesController();

              await templateService.apiHandler({
                methodName: 'get',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsSeriesController_getRemainingEpisodes: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/series/:id/remaining-episodes',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(SeriesController)),
            ...(fetchMiddlewares<RequestHandler>(SeriesController.prototype.getRemainingEpisodes)),

            async function SeriesController_getRemainingEpisodes(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsSeriesController_getRemainingEpisodes, request, response });

                const controller = new SeriesController();

              await templateService.apiHandler({
                methodName: 'getRemainingEpisodes',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_getAlbums: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/music/albums',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.getAlbums)),

            async function MusicController_getAlbums(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_getAlbums, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'getAlbums',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_getRecentlyAdded: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
                limit: {"in":"query","name":"limit","dataType":"double"},
        };
        app.get('/api/music/recently-added',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.getRecentlyAdded)),

            async function MusicController_getRecentlyAdded(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_getRecentlyAdded, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'getRecentlyAdded',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_getAlbum: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/music/albums/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.getAlbum)),

            async function MusicController_getAlbum(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_getAlbum, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'getAlbum',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_getArtists: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/music/artists',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.getArtists)),

            async function MusicController_getArtists(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_getArtists, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'getArtists',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_getArtist: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/music/artists/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.getArtist)),

            async function MusicController_getArtist(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_getArtist, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'getArtist',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_getSongs: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
                offset: {"in":"query","name":"offset","dataType":"double"},
                limit: {"in":"query","name":"limit","dataType":"double"},
                q: {"in":"query","name":"q","dataType":"string"},
        };
        app.get('/api/music/songs',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.getSongs)),

            async function MusicController_getSongs(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_getSongs, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'getSongs',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_getPlaylists: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/music/playlists',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.getPlaylists)),

            async function MusicController_getPlaylists(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_getPlaylists, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'getPlaylists',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_getPlaylist: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/music/playlists/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.getPlaylist)),

            async function MusicController_getPlaylist(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_getPlaylist, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'getPlaylist',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_createPlaylist: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"CreatePlaylistRequest"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/music/playlists',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.createPlaylist)),

            async function MusicController_createPlaylist(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_createPlaylist, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'createPlaylist',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_updatePlaylist: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdatePlaylistRequest"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.patch('/api/music/playlists/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.updatePlaylist)),

            async function MusicController_updatePlaylist(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_updatePlaylist, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'updatePlaylist',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_deletePlaylist: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.delete('/api/music/playlists/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.deletePlaylist)),

            async function MusicController_deletePlaylist(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_deletePlaylist, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'deletePlaylist',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_addPlaylistSongs: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"dataType":"nestedObjectLiteral","nestedProperties":{"songIds":{"dataType":"array","array":{"dataType":"string"},"required":true}}},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/music/playlists/:id/songs',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.addPlaylistSongs)),

            async function MusicController_addPlaylistSongs(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_addPlaylistSongs, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'addPlaylistSongs',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_removePlaylistSong: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                songId: {"in":"path","name":"songId","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.delete('/api/music/playlists/:id/songs/:songId',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.removePlaylistSong)),

            async function MusicController_removePlaylistSong(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_removePlaylistSong, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'removePlaylistSong',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_reorderPlaylist: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"dataType":"nestedObjectLiteral","nestedProperties":{"orderedSongIds":{"dataType":"array","array":{"dataType":"string"},"required":true}}},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.patch('/api/music/playlists/:id/order',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.reorderPlaylist)),

            async function MusicController_reorderPlaylist(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_reorderPlaylist, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'reorderPlaylist',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_recordPlays: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"dataType":"nestedObjectLiteral","nestedProperties":{"events":{"dataType":"array","array":{"dataType":"refObject","ref":"PlayEventInput"},"required":true}}},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/music/plays',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.recordPlays)),

            async function MusicController_recordPlays(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_recordPlays, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'recordPlays',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_getRecentlyPlayed: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
                limit: {"in":"query","name":"limit","dataType":"double"},
        };
        app.get('/api/music/recently-played',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.getRecentlyPlayed)),

            async function MusicController_getRecentlyPlayed(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_getRecentlyPlayed, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'getRecentlyPlayed',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_clearHistory: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.delete('/api/music/plays',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.clearHistory)),

            async function MusicController_clearHistory(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_clearHistory, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'clearHistory',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_getSongStream: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"MusicStreamRequest"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/music/songs/:id/stream',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.getSongStream)),

            async function MusicController_getSongStream(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_getSongStream, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'getSongStream',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicController_getSongDownload: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"MusicStreamRequest"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/music/songs/:id/download',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicController)),
            ...(fetchMiddlewares<RequestHandler>(MusicController.prototype.getSongDownload)),

            async function MusicController_getSongDownload(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicController_getSongDownload, request, response });

                const controller = new MusicController();

              await templateService.apiHandler({
                methodName: 'getSongDownload',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicDownloadsController_list: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/music/downloads',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicDownloadsController)),
            ...(fetchMiddlewares<RequestHandler>(MusicDownloadsController.prototype.list)),

            async function MusicDownloadsController_list(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicDownloadsController_list, request, response });

                const controller = new MusicDownloadsController();

              await templateService.apiHandler({
                methodName: 'list',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicDownloadsController_add: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"AddToLibraryBody"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/music/downloads',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicDownloadsController)),
            ...(fetchMiddlewares<RequestHandler>(MusicDownloadsController.prototype.add)),

            async function MusicDownloadsController_add(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicDownloadsController_add, request, response });

                const controller = new MusicDownloadsController();

              await templateService.apiHandler({
                methodName: 'add',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicDownloadsController_cancel: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.delete('/api/music/downloads/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicDownloadsController)),
            ...(fetchMiddlewares<RequestHandler>(MusicDownloadsController.prototype.cancel)),

            async function MusicDownloadsController_cancel(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicDownloadsController_cancel, request, response });

                const controller = new MusicDownloadsController();

              await templateService.apiHandler({
                methodName: 'cancel',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsMusicDownloadsController_retry: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/music/downloads/:id/retry',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(MusicDownloadsController)),
            ...(fetchMiddlewares<RequestHandler>(MusicDownloadsController.prototype.retry)),

            async function MusicDownloadsController_retry(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsMusicDownloadsController_retry, request, response });

                const controller = new MusicDownloadsController();

              await templateService.apiHandler({
                methodName: 'retry',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCatalogController_search: Record<string, TsoaRoute.ParameterSchema> = {
                q: {"in":"query","name":"q","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/catalog/search',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CatalogController)),
            ...(fetchMiddlewares<RequestHandler>(CatalogController.prototype.search)),

            async function CatalogController_search(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCatalogController_search, request, response });

                const controller = new CatalogController();

              await templateService.apiHandler({
                methodName: 'search',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCatalogController_home: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
                refresh: {"in":"query","name":"refresh","dataType":"boolean"},
        };
        app.get('/api/catalog/home',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CatalogController)),
            ...(fetchMiddlewares<RequestHandler>(CatalogController.prototype.home)),

            async function CatalogController_home(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCatalogController_home, request, response });

                const controller = new CatalogController();

              await templateService.apiHandler({
                methodName: 'home',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCatalogController_getTrack: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/catalog/tracks/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CatalogController)),
            ...(fetchMiddlewares<RequestHandler>(CatalogController.prototype.getTrack)),

            async function CatalogController_getTrack(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCatalogController_getTrack, request, response });

                const controller = new CatalogController();

              await templateService.apiHandler({
                methodName: 'getTrack',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCatalogController_getAlbum: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/catalog/albums/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CatalogController)),
            ...(fetchMiddlewares<RequestHandler>(CatalogController.prototype.getAlbum)),

            async function CatalogController_getAlbum(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCatalogController_getAlbum, request, response });

                const controller = new CatalogController();

              await templateService.apiHandler({
                methodName: 'getAlbum',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCatalogController_getArtist: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.get('/api/catalog/artists/:id',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CatalogController)),
            ...(fetchMiddlewares<RequestHandler>(CatalogController.prototype.getArtist)),

            async function CatalogController_getArtist(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCatalogController_getArtist, request, response });

                const controller = new CatalogController();

              await templateService.apiHandler({
                methodName: 'getArtist',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCatalogController_radio: Record<string, TsoaRoute.ParameterSchema> = {
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
                artistName: {"in":"query","name":"artistName","dataType":"string"},
                artistId: {"in":"query","name":"artistId","dataType":"string"},
        };
        app.get('/api/catalog/radio',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CatalogController)),
            ...(fetchMiddlewares<RequestHandler>(CatalogController.prototype.radio)),

            async function CatalogController_radio(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCatalogController_radio, request, response });

                const controller = new CatalogController();

              await templateService.apiHandler({
                methodName: 'radio',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCatalogController_getLyrics: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.get('/api/catalog/tracks/:id/lyrics',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CatalogController)),
            ...(fetchMiddlewares<RequestHandler>(CatalogController.prototype.getLyrics)),

            async function CatalogController_getLyrics(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCatalogController_getLyrics, request, response });

                const controller = new CatalogController();

              await templateService.apiHandler({
                methodName: 'getLyrics',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCatalogController_getStream: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"MusicStreamRequest"},
                req: {"in":"request","name":"req","required":true,"dataType":"object"},
        };
        app.post('/api/catalog/tracks/:id/stream',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CatalogController)),
            ...(fetchMiddlewares<RequestHandler>(CatalogController.prototype.getStream)),

            async function CatalogController_getStream(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCatalogController_getStream, request, response });

                const controller = new CatalogController();

              await templateService.apiHandler({
                methodName: 'getStream',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCatalogController_prefetch: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"dataType":"nestedObjectLiteral","nestedProperties":{"trackIds":{"dataType":"array","array":{"dataType":"string"},"required":true}}},
        };
        app.post('/api/catalog/prefetch',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CatalogController)),
            ...(fetchMiddlewares<RequestHandler>(CatalogController.prototype.prefetch)),

            async function CatalogController_prefetch(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCatalogController_prefetch, request, response });

                const controller = new CatalogController();

              await templateService.apiHandler({
                methodName: 'prefetch',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCatalogController_getSources: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
        };
        app.get('/api/catalog/tracks/:id/sources',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CatalogController)),
            ...(fetchMiddlewares<RequestHandler>(CatalogController.prototype.getSources)),

            async function CatalogController_getSources(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCatalogController_getSources, request, response });

                const controller = new CatalogController();

              await templateService.apiHandler({
                methodName: 'getSources',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsCatalogController_setSource: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"dataType":"nestedObjectLiteral","nestedProperties":{"videoId":{"dataType":"string","required":true}}},
        };
        app.put('/api/catalog/tracks/:id/source',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(CatalogController)),
            ...(fetchMiddlewares<RequestHandler>(CatalogController.prototype.setSource)),

            async function CatalogController_setSource(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsCatalogController_setSource, request, response });

                const controller = new CatalogController();

              await templateService.apiHandler({
                methodName: 'setSource',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsServersController_getPublicInfo: Record<string, TsoaRoute.ParameterSchema> = {
        };
        app.get('/api/servers/public',
            authenticateMiddleware([{"public":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ServersController)),
            ...(fetchMiddlewares<RequestHandler>(ServersController.prototype.getPublicInfo)),

            async function ServersController_getPublicInfo(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsServersController_getPublicInfo, request, response });

                const controller = new ServersController();

              await templateService.apiHandler({
                methodName: 'getPublicInfo',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsServersController_getServerStatus: Record<string, TsoaRoute.ParameterSchema> = {
        };
        app.get('/api/servers',
            authenticateMiddleware([{"cookieAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ServersController)),
            ...(fetchMiddlewares<RequestHandler>(ServersController.prototype.getServerStatus)),

            async function ServersController_getServerStatus(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsServersController_getServerStatus, request, response });

                const controller = new ServersController();

              await templateService.apiHandler({
                methodName: 'getServerStatus',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsServersController_getServerConfigKey: Record<string, TsoaRoute.ParameterSchema> = {
                key: {"in":"path","name":"key","required":true,"dataType":"string"},
        };
        app.get('/api/servers/config/:key',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ServersController)),
            ...(fetchMiddlewares<RequestHandler>(ServersController.prototype.getServerConfigKey)),

            async function ServersController_getServerConfigKey(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsServersController_getServerConfigKey, request, response });

                const controller = new ServersController();

              await templateService.apiHandler({
                methodName: 'getServerConfigKey',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsServersController_getServerConfig: Record<string, TsoaRoute.ParameterSchema> = {
        };
        app.get('/api/servers/config',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ServersController)),
            ...(fetchMiddlewares<RequestHandler>(ServersController.prototype.getServerConfig)),

            async function ServersController_getServerConfig(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsServersController_getServerConfig, request, response });

                const controller = new ServersController();

              await templateService.apiHandler({
                methodName: 'getServerConfig',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsServersController_updateServerConfig: Record<string, TsoaRoute.ParameterSchema> = {
                body: {"in":"body","name":"body","required":true,"ref":"UpdateServerConfigDTO"},
        };
        app.patch('/api/servers/config',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ServersController)),
            ...(fetchMiddlewares<RequestHandler>(ServersController.prototype.updateServerConfig)),

            async function ServersController_updateServerConfig(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsServersController_updateServerConfig, request, response });

                const controller = new ServersController();

              await templateService.apiHandler({
                methodName: 'updateServerConfig',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        const argsServersController_update: Record<string, TsoaRoute.ParameterSchema> = {
                id: {"in":"path","name":"id","required":true,"dataType":"string"},
                body: {"in":"body","name":"body","required":true,"ref":"UpdateServerDTO"},
        };
        app.patch('/api/servers/:id',
            authenticateMiddleware([{"adminAuth":[]}]),
            ...(fetchMiddlewares<RequestHandler>(ServersController)),
            ...(fetchMiddlewares<RequestHandler>(ServersController.prototype.update)),

            async function ServersController_update(request: ExRequest, response: ExResponse, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            let validatedArgs: any[] = [];
            try {
                validatedArgs = templateService.getValidatedArgs({ args: argsServersController_update, request, response });

                const controller = new ServersController();

              await templateService.apiHandler({
                methodName: 'update',
                controller,
                response,
                next,
                validatedArgs,
                successStatus: undefined,
              });
            } catch (err) {
                return next(err);
            }
        });
        // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa


    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

    function authenticateMiddleware(security: TsoaRoute.Security[] = []) {
        return async function runAuthenticationMiddleware(request: any, response: any, next: any) {

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            // keep track of failed auth attempts so we can hand back the most
            // recent one.  This behavior was previously existing so preserving it
            // here
            const failedAttempts: any[] = [];
            const pushAndRethrow = (error: any) => {
                failedAttempts.push(error);
                throw error;
            };

            const secMethodOrPromises: Promise<any>[] = [];
            for (const secMethod of security) {
                if (Object.keys(secMethod).length > 1) {
                    const secMethodAndPromises: Promise<any>[] = [];

                    for (const name in secMethod) {
                        secMethodAndPromises.push(
                            expressAuthenticationRecasted(request, name, secMethod[name], response)
                                .catch(pushAndRethrow)
                        );
                    }

                    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

                    secMethodOrPromises.push(Promise.all(secMethodAndPromises)
                        .then(users => { return users[0]; }));
                } else {
                    for (const name in secMethod) {
                        secMethodOrPromises.push(
                            expressAuthenticationRecasted(request, name, secMethod[name], response)
                                .catch(pushAndRethrow)
                        );
                    }
                }
            }

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa

            try {
                request['user'] = await Promise.any(secMethodOrPromises);

                // Response was sent in middleware, abort
                if (response.writableEnded) {
                    return;
                }

                next();
            }
            catch(err) {
                // Show most recent error as response
                const error = failedAttempts.pop();
                error.status = error.status || 401;

                // Response was sent in middleware, abort
                if (response.writableEnded) {
                    return;
                }
                next(error);
            }

            // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
        }
    }

    // WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
}

// WARNING: This file was auto-generated with tsoa. Please do not modify it. Re-run tsoa to re-generate this file: https://github.com/lukeautry/tsoa
