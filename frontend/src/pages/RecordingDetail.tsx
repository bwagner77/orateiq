import SpeechDetail from './SpeechDetail';

// Alias component to satisfy spec task T082/T083 expected file path.
// Re-exports existing SpeechDetail implementation so routing can adopt RecordingDetail
// without duplicating logic.
export default SpeechDetail;