package com.example.rbacpractice.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.example.rbacpractice.entity.SysMenu;
import com.example.rbacpractice.entity.SysRole;
import com.example.rbacpractice.entity.SysUser;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface SysUserMapper extends BaseMapper<SysUser> {

    SysUser selectByUsername(@Param("username") String username);

    List<SysRole> selectRolesByUserId(@Param("userId") Long userId);

    List<SysMenu> selectMenusByUserId(@Param("userId") Long userId);

    List<String> selectPermissionsByUserId(@Param("userId") Long userId);
}
