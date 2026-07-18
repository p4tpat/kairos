#pragma once

#include <stdexcept>

namespace kairos::exceptions {

class InvalidSolverInputError : public std::invalid_argument {
public:
  using std::invalid_argument::invalid_argument;
};

class EmptyEventsError : public InvalidSolverInputError {
public:
  using InvalidSolverInputError::InvalidSolverInputError;
};

class EmptyRoomsError : public InvalidSolverInputError {
public:
  using InvalidSolverInputError::InvalidSolverInputError;
};

class EmptyInstructorError : public InvalidSolverInputError {
public:
  using InvalidSolverInputError::InvalidSolverInputError;
};

class MissingSubjectModalityError : public InvalidSolverInputError {
public:
  using InvalidSolverInputError::InvalidSolverInputError;
};

class InvalidPreferenceOwnerError : public InvalidSolverInputError {
public:
  using InvalidSolverInputError::InvalidSolverInputError;
};

class PreferenceDayOutOfBoundsError : public InvalidSolverInputError {
public:
  using InvalidSolverInputError::InvalidSolverInputError;
};

class PreferenceSlotOutOfBoundsError : public InvalidSolverInputError {
public:
  using InvalidSolverInputError::InvalidSolverInputError;
};

class PreferenceRatingOutOfBoundsError : public InvalidSolverInputError {
public:
  using InvalidSolverInputError::InvalidSolverInputError;
};

class InvalidTimeslotReferenceError : public InvalidSolverInputError {
public:
  using InvalidSolverInputError::InvalidSolverInputError;
};

class SolverError : public std::runtime_error {
public:
  using std::runtime_error::runtime_error;
};

class SolverRunningError : public SolverError {
public:
  using SolverError::SolverError;
};

class SolvabilityConflictError : public SolverError {
public:
  using SolverError::SolverError;
};

class SolverUninitializedError : public SolverError {
public:
  using SolverError::SolverError;
};

class SolverNotReadyError : public SolverError {
public:
  using SolverError::SolverError;
};

class SolverNotRunningError : public SolverError {
public:
  using SolverError::SolverError;
};

} // namespace kairos::exceptions
