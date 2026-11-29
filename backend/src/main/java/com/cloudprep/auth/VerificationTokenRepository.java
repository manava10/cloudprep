package com.cloudprep.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface VerificationTokenRepository extends JpaRepository<VerificationToken, Long> {

    Optional<VerificationToken> findByTokenAndType(String token, TokenType type);

    Optional<VerificationToken> findFirstByUserIdAndTypeOrderByCreatedAtDesc(Long userId, TokenType type);

    /** Invalidate older unused tokens of a type when a new one is issued. */
    @Modifying
    @Query("delete from VerificationToken t where t.user.id = :userId and t.type = :type and t.usedAt is null")
    void deleteUnusedByUserAndType(@Param("userId") Long userId, @Param("type") TokenType type);
}
